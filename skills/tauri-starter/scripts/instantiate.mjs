#!/usr/bin/env node
// Copies the starter template into a target directory and substitutes identity placeholders and optional native integrations:
// {{PRODUCT_NAME}}, {{IDENTIFIER}}, {{CRATE_NAME}} and {{LIB_NAME}} (the crate name with "-" as "_" and a "_lib" suffix:
// a library named like the binary makes Cargo warn about clashing output files on Windows).
// Usage: node instantiate.mjs [--ui web|sigrid] --mode <new|adapt> --target <dir> --name <product> --id <reverse-dns> --crate <kebab-case>
// Exit codes: 0 done, 2 invalid argument, 3 target conflict, 4 a placeholder remains.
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
  // npm filters .gitignore and Cargo scans every Cargo.toml in a Git dependency.
  // Restore those names only in the generated application.
  // tauri-plugin-sigrid owns mobile insets. Only the plain web profile patches MainActivity.
  const files = walk(root).filter((file) => !(sigrid && folder === 'core' && relative(root, file).startsWith('android' + sep)));
  return files.map((file) => {
    const path = relative(root, file);
    const output = path === '_gitignore' ? '.gitignore' : path === '_Cargo.toml' ? 'Cargo.toml' : path;
    return { file, dest: join(targetRoot, into, output) };
  });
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

// Adapt never installs or executes the host's dependencies. A package name alone cannot establish
// compatibility with this Tauri 2 core. Stop on ambiguous ranges rather than resolving tags online.
function checkFrontend() {
  const readObject = (file) => {
    const path = join(targetRoot, file);
    const info = entry(path);
    if (!info) return;
    if (!info.isFile()) fail(3, `${path} must be a regular file; nothing was written`);
    try {
      const data = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
      if (data && typeof data === 'object' && !Array.isArray(data)) return data;
    } catch { /* report the path without printing host data */ }
    fail(3, `Cannot read a JSON object from ${path}; nothing was written`);
  };
  const manifest = readObject('package.json');
  if (!manifest) return;
  const lockFile = entry(join(targetRoot, 'npm-shrinkwrap.json')) ? 'npm-shrinkwrap.json' : 'package-lock.json';
  let lock;
  const tauri = /^@tauri-apps\/(api|cli)$/;
  const v2 = /^(?:[~^=]\s*)?v?2(?:\.(?:\d+|[xX*])){0,2}(?:\+[\w.-]+)?$/;
  const bounded = /^>=\s*2(?:\.\d+){0,2}\s+(?:<\s*(?:3(?:\.0){0,2}(?:-0)?|2\.\d+(?:\.\d+)?)|<=\s*2(?:\.\d+){0,2})$/;
  const conflict = (file, key) => fail(3,
    `${file}: ${key} must target stable Tauri 2.x. Check the dependency and lockfile before adapting; nothing was written`);
  for (const section of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
    const deps = manifest[section];
    if (deps === undefined) continue;
    if (!deps || typeof deps !== 'object' || Array.isArray(deps)) {
      fail(3, `package.json: ${section} must be an object; nothing was written`);
    }
    for (const [name, spec] of Object.entries(deps)) {
      const alias = typeof spec === 'string' && /^npm:@tauri-apps\/(?:api|cli)(?:@(.*))?$/.exec(spec.trim());
      if (!tauri.test(name) && !alias) continue;
      const range = alias ? alias[1] : spec;
      if (typeof range !== 'string' || !range.split('||').every((s) => v2.test(s.trim()) || bounded.test(s.trim()))) {
        conflict('package.json', `${section}.${name}`);
      }
      lock ??= readObject(lockFile) ?? {};
      const resolved = lock.packages?.[`node_modules/${name}`] ?? lock.dependencies?.[name];
      if (resolved && !/^2\.\d+\.\d+(?:\+[\w.-]+)?$/.test(resolved.version)) conflict(lockFile, name);
    }
  }
}

if (mode === 'adapt') checkFrontend();

// Product names are escaped for the file type they land in; the other values are validated above.
const quoted = (s) => JSON.stringify(s).slice(1, -1);
const html = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const escapers = { '.json': quoted, '.toml': quoted, '.rs': quoted, '.ts': quoted, '.tsx': quoted, '.js': quoted, '.mjs': quoted, '.html': html };
const decoder = new TextDecoder('utf-8', { fatal: true });
const remaining = [];

// Optional native code is composed before any output is written, including in adapt mode.
const include = (folder, filename) => readFileSync(join(assets, folder, filename), 'utf8').trimEnd();
const extension = (filename) => (sigrid ? include('sigrid-native', filename) : '');
// Even adapt mode uses the tag of the shipped Sigrid UI. Never infer a Rust source from user input.
function sigridDependency() {
  const pkg = JSON.parse(include('sigrid', 'package.json'));
  const pin = /^https:\/\/github\.com\/acaprino\/sigrid\/releases\/download\/v(\d+\.\d+\.\d+)\/acaprino-sigrid-\1\.tgz$/.exec(pkg.dependencies['@acaprino/sigrid']);
  if (!pin) fail(4, 'Invalid Sigrid release pin in the starter');
  return `\nserde_json = "1"\ntauri-plugin-sigrid = { git = "https://github.com/acaprino/sigrid", tag = "v${pin[1]}" }`;
}
const native = {
  WEB_READY: ui === 'web' ? include('web-native', 'ready.rs.inc') + '\n\n' : '',
  NATIVE_PLUGIN: sigrid ? sigridDependency() : '',
  NATIVE_DEPS: extension('dependencies.toml'),
  NATIVE_SETUP: extension('builder.rs.inc') || '    let builder = builder.invoke_handler(tauri::generate_handler![\n        platform_name,\n        app_ready,\n        get_system_accent\n    ]);',
  NATIVE_CSP: sigrid ? "; font-src 'self' data:; media-src 'self' data: blob:" : '',
  // The page's ground: --color-paper of the theme in sigrid/src/look.ts, or --canvas in web/src/shell.css.
  GROUND_LIGHT: sigrid ? '0xff, 0xff, 0xff' : '0xf7, 0xf8, 0xfb',
  GROUND_DARK: sigrid ? '0x11, 0x12, 0x14' : '0x15, 0x16, 0x1b',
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
  if (file === join(assets, 'core', 'tauri.conf.json')) {
    const config = JSON.parse(data);
    // Adapt mode keeps the existing page usable before it calls app_ready or wires up TauriNative.
    if (mode === 'new') config.app.windows[0].visible = false;
    if (sigrid) config.plugins = { sigrid: { insets: 'edge', holdFirstFrame: mode === 'new', holdTimeoutMs: 3000 } };
    return { dest, data: JSON.stringify(config, null, 2) + '\n' };
  }
  // Only the diagnostics UI links to Tauri's site. Other profiles opt into URLs themselves.
  if ((sigrid || mode === 'adapt') && dirname(file) === join(assets, 'core', 'capabilities')) {
    const capability = JSON.parse(data);
    capability.permissions = capability.permissions.filter((p) => p.identifier !== 'opener:allow-open-url');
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
