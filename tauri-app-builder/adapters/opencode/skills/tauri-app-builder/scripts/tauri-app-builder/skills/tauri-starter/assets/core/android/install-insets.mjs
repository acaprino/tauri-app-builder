// Run after "tauri android init". Only patch the unmodified Tauri 2.13 activity.
// A different layout or existing inset handler needs a manual merge.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const folder = '{{IDENTIFIER}}'.replaceAll('.', '/');
const path = fileURLToPath(new URL(`../gen/android/app/src/main/java/${folder}/MainActivity.kt`, import.meta.url));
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
const body = readFileSync(new URL('./insets.kt.inc', import.meta.url), 'utf8').trimEnd().replaceAll('\r\n', '\n');
const bars = `{{ANDROID_BARS}}`;
const activity = bars ? original.slice(0, -1) + '\n' + bars + '\n}' : original;
const patched = activity.replace('    super.onCreate(savedInstanceState)', line => line + '\n' + body);

if (pkg.replaceAll('`', '') !== 'package {{IDENTIFIER}}' ||
    ![original, patched].includes(source.trimEnd())) {
  throw new Error('MainActivity.kt differs from the Tauri 2.13 template. Review and merge android/insets.kt.inc after super.onCreate and any system bar method once. No changes written.');
}
if (source.trimEnd() === original) {
  const result = patched + source.slice(original.length);
  writeFileSync(path, raw.includes('\r\n') ? result.replaceAll('\n', '\r\n') : result);
}
console.log('Android insets installed in ' + path);
