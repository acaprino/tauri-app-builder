// Run after "tauri ios init" on macOS. Installs SigridIosBridge.swift into the generated Apple Sources
// directory and activates the `ios-bridge` Cargo feature once. Refuses unexpected drift in an existing bridge.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const iosDir = fileURLToPath(new URL('.', import.meta.url));
const tauriRoot = dirname(iosDir);
const appleSources = join(tauriRoot, 'gen', 'apple', 'Sources');
if (!existsSync(appleSources)) {
  throw new Error(`Apple project not found at ${appleSources}. Run "npm run tauri -- ios init" on macOS first.`);
}

const dirs = readdirSync(appleSources, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
if (dirs.length === 0) {
  throw new Error(`No Swift source folder found under ${appleSources}.`);
}
const targetDir = join(appleSources, dirs[0]);
const bridgeSource = readFileSync(new URL('./SigridIosBridge.swift', import.meta.url), 'utf8');
const bridgeDest = join(targetDir, 'SigridIosBridge.swift');

if (existsSync(bridgeDest)) {
  const current = readFileSync(bridgeDest, 'utf8');
  if (current !== bridgeSource) {
    throw new Error(`${bridgeDest} differs from the starter template. Merge ios/SigridIosBridge.swift manually. No changes written.`);
  }
} else {
  mkdirSync(targetDir, { recursive: true });
  writeFileSync(bridgeDest, bridgeSource);
}

// Enable `ios-bridge` in default Cargo features once so Xcode builds link the Swift symbols automatically.
const cargoPath = join(tauriRoot, 'Cargo.toml');
const cargoRaw = readFileSync(cargoPath, 'utf8');
const marker = 'ios-bridge = []';
const enabledMarker = 'default = ["ios-bridge"]\nios-bridge = []';
if (cargoRaw.includes(marker) && !cargoRaw.includes('default = ["ios-bridge"]')) {
  const updated = cargoRaw.replace(marker, cargoRaw.includes('\r\n') ? enabledMarker.replaceAll('\n', '\r\n') : enabledMarker);
  writeFileSync(cargoPath, updated);
}

console.log(`iOS native bridge installed in ${bridgeDest} (Xcode project target: ${dirs[0]}).`);
console.log('Ensure SigridIosBridge.swift is included in the Xcode Compile Sources phase before building.');
