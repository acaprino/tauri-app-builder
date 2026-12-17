// Run after "tauri android init". Only patch the unmodified Tauri 2.13 activity.
// Usage: node src-tauri/android/install-insets.mjs [--design a|b]
//   --design=a (default): native content padding + smooth IME animation + WebView tuning.
//   --design=b: edge-to-edge behind transparent bars (CSS --safe-top|right|bottom|left) + native IME animation.
// A different layout or existing inset handler needs a manual merge.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const fail = (code, message) => {
  console.error(message);
  process.exit(code);
};

let designArg;
try {
  designArg = parseArgs({ options: { design: { type: 'string', default: 'a' } } }).values.design;
} catch (error) {
  fail(2, `${error.message}\nUsage: node src-tauri/android/install-insets.mjs [--design a|b]`);
}
if (designArg !== 'a' && designArg !== 'b') {
  fail(2, `Unsupported --design="${designArg}". Expected "a" (native padding) or "b" (edge-to-edge CSS vars).`);
}

const folder = '{{IDENTIFIER}}'.replaceAll('.', '/');
const path = fileURLToPath(new URL(`../gen/android/app/src/main/java/${folder}/MainActivity.kt`, import.meta.url));
if (!existsSync(path)) {
  fail(1, `MainActivity.kt not found at ${path}; run "tauri android init" first.`);
}
const raw = readFileSync(path, 'utf8');
const source = raw.replaceAll('\r\n', '\n');
const pkg = source.split('\n')[0];
const original = `${pkg}

import android.os.Bundle
import androidx.activity.enableEdgeToEdge

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
  }
}`;
const renderDesign = (file) => {
  const snippet = readFileSync(new URL(file, import.meta.url), 'utf8').trimEnd().replaceAll('\r\n', '\n');
  return original.replace('    super.onCreate(savedInstanceState)', (line) => line + '\n' + snippet);
};
const patchedA = renderDesign('./insets.kt.inc');
const patchedB = renderDesign('./insets-design-b.kt.inc');
const patched = designArg === 'b' ? patchedB : patchedA;
const trimmed = source.trimEnd();

if (pkg.replaceAll('`', '') !== 'package {{IDENTIFIER}}' ||
    ![original, patchedA, patchedB].includes(trimmed)) {
  fail(1, 'MainActivity.kt differs from the Tauri 2.13 template. Review and merge android/insets.kt.inc (or insets-design-b.kt.inc) after super.onCreate once. No changes written.');
}
if (trimmed !== patched) {
  const trailing = source.slice(trimmed.length);
  const result = patched + trailing;
  writeFileSync(path, raw.includes('\r\n') ? result.replaceAll('\n', '\r\n') : result);
}
console.log(`Android insets (design ${designArg.toUpperCase()}) installed in ${path}`);
