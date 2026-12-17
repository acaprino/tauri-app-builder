#!/usr/bin/env node
// Read-only. Without --target check both lanes. A single device only needs its own ABI.
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';

const targets = { aarch64: 'aarch64-linux-android', x86_64: 'x86_64-linux-android' };
let selected;
try {
  selected = parseArgs({ options: { target: { type: 'string' } } }).values.target;
  if (selected !== undefined && !Object.hasOwn(targets, selected)) throw new Error();
} catch {
  console.error('Usage: node check-android.mjs [--target aarch64|x86_64]');
  process.exit(2);
}

function entries(path) {
  try { return readdirSync(path); } catch { return []; }
}
function file(path) {
  try { return statSync(path).isFile(); } catch { return false; }
}
const exe = name => process.platform === 'win32' ? name + '.exe' : name;
const run = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8', timeout: 15000, windowsHide: true });
const missing = [];

// Gradle honors JAVA_HOME even when another Java on PATH works. A JRE alone lacks javac.
const java = name => process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin', exe(name)) : exe(name);
const compiler = run(java('javac'), ['-version']);
const runtime = run(java('java'), ['-version']);
const major = result => Number((result.stdout + result.stderr).match(/(?:javac |version ")(\d+)/)?.[1] ?? 0);
if (compiler.status !== 0 || runtime.status !== 0 || major(compiler) < 17 || major(runtime) < 17) {
  missing.push('JDK 17+');
}

const sdk = process.env.ANDROID_HOME;
if (!sdk || !entries(sdk).length) {
  missing.push('ANDROID_HOME');
} else {
  const hasTool = (folder, tool) => entries(join(sdk, folder)).some(version => file(join(sdk, folder, version, tool)));
  if (!hasTool('platforms', 'android.jar')) missing.push('SDK platform');
  if (!hasTool('build-tools', exe('aapt2'))) missing.push('SDK build-tools');
  if (!file(join(sdk, 'platform-tools', exe('adb')))) missing.push('adb');
}

const ndk = process.env.NDK_HOME;
if (!ndk || !file(join(ndk, 'source.properties')) || !entries(join(ndk, 'toolchains', 'llvm', 'prebuilt')).some(
  host => file(join(ndk, 'toolchains', 'llvm', 'prebuilt', host, 'bin', exe('clang')))
)) missing.push('NDK_HOME');

const rustup = run('rustup', ['target', 'list', '--installed']);
if (rustup.status !== 0) {
  missing.push('rustup');
} else {
  for (const target of selected ? [targets[selected]] : Object.values(targets)) {
    if (!rustup.stdout.split(/\s+/).includes(target)) missing.push('Rust target ' + target);
  }
}

console.log(JSON.stringify({ ok: !missing.length, missing }));
process.exitCode = missing.length ? 1 : 0;
