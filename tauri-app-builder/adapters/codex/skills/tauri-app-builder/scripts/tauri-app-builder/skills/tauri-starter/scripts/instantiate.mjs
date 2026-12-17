#!/usr/bin/env node
// Copies the starter template into a target directory and substitutes identity placeholders and optional native integrations:
// {{PRODUCT_NAME}}, {{IDENTIFIER}}, {{CRATE_NAME}} and {{LIB_NAME}} (the crate name with "-" as "_" and a "_lib" suffix:
// a library named like the binary makes Cargo warn about clashing output files on Windows).
// Usage: node instantiate.mjs [--ui web|sigrid] --mode <new|adapt> --target <dir> --name <product> --id <reverse-dns> --crate <kebab-case>
// Exit codes: 0 done, 2 invalid argument, 3 would overwrite something, 4 a placeholder remains.
// Nothing is written unless every check passes.
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const fail = (code, message) => {
  console.error(message);
  process.exit(code);
};

let args;
try {
  const options = Object.fromEntries(['mode', 'target', 'name', 'id', 'crate', 'assets', 'ui'].map((k) => [k, { type: 'string' }]));
  args = parseArgs({ options }).values;
} catch (error) {
  fail(2, error.message);
}

const { mode, target, name, id, crate, ui = 'web' } = args;
if (!['web', 'sigrid'].includes(ui)) fail(2, '--ui must be "web" or "sigrid"');
const sigrid = ui === 'sigrid';
if (mode !== 'new' && mode !== 'adapt') fail(2, '--mode must be "new" or "adapt"');
if (!target) fail(2, '--target is required');
// Tauri's config schema: productName must match ^[^/\\:*?"<>|]+$ (checked before any file is written).
if (!name?.trim() || /[\u0000-\u001f\u007f/\\:*?"<>|]/.test(name)) fail(2, '--name must be non-empty, without control characters and without / \\ : * ? " < > |');
if (!/^[A-Za-z][A-Za-z0-9]*(\.[A-Za-z][A-Za-z0-9]*)+$/.test(id ?? '')) fail(2, '--id must be a reverse-DNS identifier such as com.example.app (letters and digits in each segment)');
// The identifier becomes the Android package name, whose segments cannot be Java keywords.
const javaKeywords = new Set(('abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if '
  + 'implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw '
  + 'throws transient try void volatile while true false null').split(' '));
const badSegment = id.split('.').find((segment) => javaKeywords.has(segment.toLowerCase()));
if (badSegment) fail(2, `--id segment "${badSegment}" is a Java keyword and cannot be part of an Android package name`);
if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(crate ?? '')) fail(2, '--crate must be lowercase kebab-case such as my-app');

const targetRoot = resolve(target);
if (existsSync(targetRoot) && !statSync(targetRoot).isDirectory()) fail(2, `--target is not a directory: ${targetRoot}`);

const assets = resolve(args.assets ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'assets'));
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

// Template folder, and where it lands under the target.
const sources = [['core', 'src-tauri'], ...(sigrid ? [['sigrid-core', 'src-tauri']] : []), ...(mode === 'new' ? [[ui, '']] : [])];
const plan = sources.flatMap(([folder, into]) => {
  const root = join(assets, folder);
  if (!existsSync(root)) fail(2, `template folder missing: ${root}`);
  return walk(root).map((file) => ({ file, dest: join(targetRoot, into, relative(root, file)) }));
});

// Reject dangling links and linked subdirectories before creating any files.
const entry = (path) => lstatSync(path, { throwIfNoEntry: false });
if (entry(join(targetRoot, 'src-tauri'))) fail(3, `${join(targetRoot, 'src-tauri')} already exists; nothing was written`);
const clashes = plan.filter(({ dest }) => {
  let parent = targetRoot;
  for (const part of relative(targetRoot, dirname(dest)).split(sep).filter(Boolean)) {
    parent = join(parent, part);
    const info = entry(parent);
    if (info && !info.isDirectory()) return true;
  }
  return Boolean(entry(dest));
});
if (clashes.length) fail(3, `would overwrite: ${clashes.map((p) => p.dest).join(', ')}; nothing was written`);

// Product names are escaped for the file type they land in; the other values are validated above.
const quoted = (s) => JSON.stringify(s).slice(1, -1);
const html = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const escapers = { '.json': quoted, '.toml': quoted, '.rs': quoted, '.ts': quoted, '.js': quoted, '.mjs': quoted, '.html': html };
const decoder = new TextDecoder('utf-8', { fatal: true });
const remaining = [];

// Optional native code is composed before any output is written, including in adapt mode.
const extension = (filename) => sigrid ? readFileSync(join(assets, 'sigrid-native', filename), 'utf8').trimEnd() : '';
const native = {
  NATIVE_DEPS: extension('dependencies.toml'),
  NATIVE_SETUP: extension('builder.rs.inc') || '    let builder = builder.invoke_handler(tauri::generate_handler![platform_name, app_ready, get_system_accent]);',
  NATIVE_MODULE: sigrid ? '\n#[cfg(any(mobile, test))]\nmod sigrid;' : '',
  ANDROID_BARS: extension('bars.kt.inc'),
  NATIVE_CSP: sigrid ? "; font-src 'self' data:; media-src 'self' data: blob:" : '',
};

const outputs = plan.map(({ file, dest }) => {
  const bytes = readFileSync(file);
  let text;
  try {
    text = bytes.includes(0) ? null : decoder.decode(bytes);
  } catch {
    text = null;
  }
  if (text === null) return { dest, data: bytes };
  const ext = file.slice(file.lastIndexOf('.'));
  const values = { ...native, PRODUCT_NAME: (escapers[ext] ?? ((s) => s))(name), IDENTIFIER: id, CRATE_NAME: crate, LIB_NAME: `${crate.replaceAll('-', '_')}_lib` };
  const data = text.replace(/\{\{\s*([A-Za-z][A-Za-z0-9_-]*)\s*\}\}/g, (token, key) => {
    if (token === `{{${key}}}` && Object.hasOwn(values, key)) return values[key];
    remaining.push(`${relative(assets, file)}: ${token}`);
    return token;
  });
  // Only the diagnostics UI links to Tauri's site. Other profiles opt into URLs themselves.
  if ((sigrid || mode === 'adapt') && dirname(file) === join(assets, 'core', 'capabilities')) {
    const capability = JSON.parse(data);
    capability.permissions = capability.permissions.filter(p => p.identifier !== 'opener:allow-open-url');
    return { dest, data: JSON.stringify(capability, null, 2) + '\n' };
  }
  return { dest, data };
});

if (remaining.length) fail(4, `placeholders left in the template: ${remaining.join(', ')}; nothing was written`);

for (const { dest, data } of outputs) {
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, data, { flag: 'wx' });
}
console.log(JSON.stringify({ written: outputs.map((o) => relative(targetRoot, o.dest).split(sep).join('/')) }));
