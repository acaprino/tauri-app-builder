#!/usr/bin/env node
// Read-only: every call is a GET through `gh api`. It starts no run and writes no file.
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const usage = 'Usage: node ci-report.mjs <owner/repo> [--workflow <file.yml>] [--branch <name>] [--runs <1-20>]';

class ReportError extends Error {}

function get(path) {
  const result = spawnSync('gh', ['api', '--method', 'GET', path], {
    encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, windowsHide: true,
  });
  if (result.error?.code === 'ENOENT') {
    throw new ReportError('GitHub CLI (gh) is missing. Install it from https://cli.github.com, then run: gh auth login');
  }
  if (result.error) throw new ReportError(`gh api ${path}: ${result.error.message}`);
  // gh exits with 4 when a command needs a login.
  if (result.status === 4 || /HTTP 401/.test(result.stderr)) {
    throw new ReportError('GitHub CLI (gh) is not logged in. Run: gh auth login');
  }
  if (result.status !== 0) {
    const hint = /HTTP 404/.test(result.stderr) ? ' (wrong name, or this login cannot read it)' : '';
    throw new ReportError(`gh api ${path}: ${result.stderr.trim()}${hint}`);
  }
  return result.stdout;
}

const isCargoKey = key => /cargo|rust|target/i.test(key);

/** Reads one job log: crates compiled, cache states, and cores and parallel jobs when the log states them. */
export function readLog(log) {
  const cache = new Set();
  const parallel = new Set();
  let crates = 0;
  let cores;
  let nprocRan = false;
  for (const raw of log.split(/\r?\n/)) {
    const line = raw.replace(/\x1b\[[0-9;]*m/g, '').replace(/^\uFEFF?\d{4}-\d\d-\d\dT[\d:.]+Z /, '');

    if (/(?:^|\s)(?:Compiling|Checking) [\w-]+ v\d+\.\d/.test(line)) crates += 1;

    // Swatinem/rust-cache, then actions/cache with a key that names Cargo.
    const restored = line.match(/^Restored from cache key ".*" full match: (true|false)/);
    const hit = line.match(/^Cache hit for( restore-key)?: (\S+)/);
    if (/^No cache found\./.test(line)) cache.add('no cache');
    else if (restored) cache.add(restored[1] === 'true' ? 'exact' : 'partial');
    else if (hit && isCargoKey(hit[2])) cache.add(hit[1] ? 'partial' : 'exact');
    else if (/^Cache not found for input keys: /.test(line) && isCargoKey(line)) cache.add('no cache');
    else if (/^\.\.\. Saving cache \.\.\./.test(line)) cache.add('saved');
    else if (/^Cache saved with key: /.test(line) && isCargoKey(line)) cache.add('saved');

    if (line.startsWith('##[group]Run ')) nprocRan = false;
    if (/^(?:##\[group\]Run )?\s*nproc\s*$/.test(line)) nprocRan = true;
    else if (nprocRan && cores === undefined && /^\d{1,3}$/.test(line)) cores = Number(line);

    const jobs = line.match(/\bCARGO_BUILD_JOBS: (\d+)/) ?? line.match(/\bcargo\b.*\s(?:--jobs[ =]|-j ?)(\d+)/);
    if (jobs) parallel.add(jobs[1]);
  }
  return { crates, cache: [...cache], cores, parallel: [...parallel] };
}

/** Cores of GitHub's standard hosted runners, or undefined for any other label. */
export function coresOfLabel(labels, isPrivate) {
  for (const label of labels) {
    if (label === 'ubuntu-slim') return 1;
    if (/^(?:ubuntu-(?:latest|\d\d\.\d\d(?:-arm)?)|windows-(?:latest|\d{4}|11-arm))$/.test(label)) return isPrivate ? 2 : 4;
    if (/^macos-\d+-intel$/.test(label)) return 4;
    if (/^macos-(?:latest|\d+)$/.test(label)) return 3;
  }
  return undefined;
}

function readJob(repo, job, isPrivate) {
  let log;
  try {
    log = get(`repos/${repo}/actions/jobs/${job.id}/logs`);
  } catch (error) {
    if (!/HTTP (?:404|410)/.test(error.message)) throw error;
  }
  const minutes = ((Date.parse(job.completed_at) - Date.parse(job.started_at)) / 60000).toFixed(1);
  const labelCores = coresOfLabel(job.labels, isPrivate);
  if (log === undefined) return [job.name, job.conclusion, minutes, 'log gone', 'log gone', labelCores ? `~${labelCores}` : '?', '?'];
  const { crates, cache, cores, parallel } = readLog(log);
  return [
    job.name,
    job.conclusion,
    minutes,
    crates,
    cache.join(', ') || 'none seen',
    cores ?? (labelCores ? `~${labelCores}` : '?'),
    parallel.join(', ') || (crates ? 'default' : '-'),
  ];
}

function report(repo, { workflow, branch, runs }) {
  const isPrivate = JSON.parse(get(`repos/${repo}`)).private;
  const query = new URLSearchParams({ status: 'completed', per_page: runs });
  if (branch) query.set('branch', branch);
  const source = workflow ? `workflows/${encodeURIComponent(workflow)}/runs` : 'runs';
  const found = JSON.parse(get(`repos/${repo}/actions/${source}?${query}`)).workflow_runs;
  if (!found.length) {
    console.log('No completed run matches.');
    return;
  }
  for (const run of found) {
    console.log(`\n${run.path.split('/').pop()}, run ${run.id}, ${run.head_branch}, ${run.event}, ${run.conclusion}, ${run.run_started_at}\n`);
    console.log('| job | result | minutes | crates | cache | cores | cargo jobs |');
    console.log('|---|---|---|---|---|---|---|');
    // shortcut: the first 100 jobs of a run, page through them when a matrix is larger.
    const jobs = JSON.parse(get(`repos/${repo}/actions/runs/${run.id}/jobs?per_page=100`)).jobs;
    for (const job of jobs.filter(job => job.conclusion !== 'skipped')) {
      const cells = readJob(repo, job, isPrivate).map(cell => String(cell).replaceAll('|', '\\|'));
      console.log(`| ${cells.join(' | ')} |`);
    }
  }
  console.log('\ncrates: Compiling and Checking lines. ~N cores: from the runner label, not measured. default: Cargo uses every core.');
}

function main() {
  let repo;
  let options;
  try {
    const { values, positionals } = parseArgs({
      allowPositionals: true,
      options: {
        workflow: { type: 'string' },
        branch: { type: 'string' },
        runs: { type: 'string', default: '3' },
      },
    });
    [repo] = positionals;
    options = { ...values, runs: Number(values.runs) };
    if (positionals.length !== 1 || !/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('Expected one <owner/repo>.');
    if (!Number.isInteger(options.runs) || options.runs < 1 || options.runs > 20) throw new Error('--runs takes 1 to 20.');
  } catch (error) {
    console.error(`${error.message}\n${usage}`);
    process.exitCode = 2;
    return;
  }
  try {
    report(repo, options);
  } catch (error) {
    if (!(error instanceof ReportError)) throw error;
    console.error(error.message);
    process.exitCode = 1;
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) main();
