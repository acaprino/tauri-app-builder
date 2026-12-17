"""Contract tests against what the plugin actually ships, including the unpacked store gate."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SLUG = "tauri-app-builder"
PLUGIN = Path(os.environ["MURO_PROJECT"]) / "release" / SLUG if os.getenv("MURO_PROJECT") else ROOT / SLUG
SKILLS = PLUGIN / "scripts" / SLUG / "skills"
STARTER = SKILLS / "tauri-starter"
NODE = shutil.which("node")


class DistributionTests(unittest.TestCase):
    def test_every_intent_includes_counter_review(self):
        for path in (PLUGIN / "capabilities").glob("*.md"):
            fields = dict(line.split(": ", 1) for line in path.read_text().split("---", 2)[1].splitlines() if ": " in line)
            intents = json.loads(fields["intents"])
            checks = json.loads(fields["intent_checks"])
            self.assertEqual(set(checks), {item["id"] for item in intents})
            for name in checks:
                self.assertIn("counter_review_recorded", checks[name], name)

    def test_packaged_starter_matches_all_adapters(self):
        with zipfile.ZipFile(ROOT / f"{SLUG}.mp") as archive:
            prefix = f"inputs/{SLUG}/skills/tauri-starter/"
            files = {path[len(prefix):]: archive.read(path) for path in archive.namelist()
                     if path.startswith((prefix + "assets/", prefix + "scripts/"))}
        self.assertIn("assets/core/android/install-insets.mjs", files)
        self.assertIn("assets/web/src/shell.css", files)
        scripts = list((PLUGIN / "adapters").rglob("instantiate.mjs"))
        self.assertEqual(len(scripts), 8)
        for directory in [STARTER, *(script.parents[1] for script in scripts)]:
            for name, content in files.items():
                self.assertEqual((directory / name).read_bytes(), content, str(directory / name))

    @unittest.skipUnless(shutil.which("git"), "Source snapshot verification requires Git")
    def test_static_source_pin_is_reproducible_from_inputs(self):
        # The source snapshot has no remote release tag. Reproduce the root Git commit offline.
        with tempfile.TemporaryDirectory() as temp, zipfile.ZipFile(ROOT / f"{SLUG}.mp") as archive:
            source = json.loads(archive.read("sources.json"))["sources"][0]
            prefix = f"inputs/{SLUG}/"
            for name in archive.namelist():
                if name.startswith(prefix):
                    path = Path(archive.extract(name, temp))
                    if archive.getinfo(name).external_attr >> 16 & 0o111:
                        path.chmod(0o755)
            cwd = Path(temp) / prefix
            env = dict(os.environ, GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_NOSYSTEM="1")
            for role in ("AUTHOR", "COMMITTER"):
                env[f"GIT_{role}_NAME"] = "Tauri App Builder"
                env[f"GIT_{role}_EMAIL"] = "snapshot@tauri-app-builder.invalid"
                env[f"GIT_{role}_DATE"] = "2026-12-12T00:00:00Z"

            def git(*args):
                return subprocess.check_output(["git", *args], cwd=cwd, env=env, text=True).strip()

            git("init", "--quiet")
            git("add", "-f", ".")
            commit = git("commit-tree", git("write-tree"), "-m", "Tauri App Builder 0.1.1 packaged inputs")
            self.assertEqual(commit, source["commit"])


@unittest.skipUnless(NODE, "Node is required for starter integration tests")
class StarterTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.target = self.root / "Test app"

    def run_node(self, script, *args, expected=0, env=None):
        result = subprocess.run([NODE, script, *args], cwd=self.root, env=env,
                                text=True, capture_output=True, timeout=30)
        self.assertEqual(result.returncode, expected, result.stderr + result.stdout)
        return result.stdout

    def scaffold(self, mode="new", identifier="app.test.studio", ui="web", **kwargs):
        return self.run_node(STARTER / "scripts/instantiate.mjs", "--mode", mode, "--target", self.target,
                             "--name", "Luce & Caffè", "--id", identifier, "--crate", "my-studio", "--ui", ui, **kwargs)

    def test_new_app_is_complete_and_repeat_is_safe(self):
        written = json.loads(self.scaffold())["written"]
        self.assertIn("src-tauri/android/insets.kt.inc", written)
        self.assertIn("src/shell.css", written)
        self.assertIn("Luce &amp; Caffè", (self.target / "index.html").read_text())
        config = json.loads((self.target / "src-tauri/tauri.conf.json").read_text())
        self.assertEqual(config["productName"], "Luce & Caffè")
        self.assertTrue(config["app"]["security"]["csp"])
        self.assertFalse(config["app"].get("withGlobalTauri", False))
        for filename in written:
            self.assertNotIn(b"{{", (self.target / filename).read_bytes(), filename)
        (self.target / "src/main.ts").write_text("keep")
        self.scaffold(expected=3)
        self.assertEqual((self.target / "src/main.ts").read_text(), "keep")

    def test_sigrid_selects_one_ui_and_scoped_native_integrations(self):
        self.scaffold(ui="unknown", expected=2)
        self.assertFalse(self.target.exists())
        files = json.loads(self.scaffold(ui="sigrid"))["written"]
        self.assertEqual(len(files), len(set(files)))
        self.assertNotIn("src/shell.css", files)
        self.assertNotIn("src/main.ts", files)
        self.assertIn("src/NativeRoot.tsx", files)
        for name in files:
            self.assertNotIn(b"{{", (self.target / name).read_bytes(), name)
        native = (self.target / "src/NativeRoot.tsx").read_text()
        self.assertEqual(native.count("<TauriNative"), 1)
        self.assertNotIn("ThemeShell", native)
        css = (self.target / "src/app.css").read_text()
        self.assertNotIn("{", css)
        core = self.target / "src-tauri"
        self.assertIn("tauri-plugin-haptics", (core / "Cargo.toml").read_text())
        self.assertIn("ios-bridge = []", (core / "Cargo.toml").read_text())
        self.assertIn("sigrid::set_system_bars", (core / "src/lib.rs").read_text())
        self.assertIn("get_system_accent", (core / "src/lib.rs").read_text())
        self.assertIn("src-tauri/src/desktop.rs", files)
        self.assertIn("src-tauri/ios/SigridIosBridge.swift", files)
        self.assertIn("src-tauri/ios/install-ios.mjs", files)
        self.assertIn("src-tauri/android/insets-design-b.kt.inc", files)
        conf = json.loads((core / "tauri.conf.json").read_text())
        self.assertIn("font-src 'self'", conf["app"]["security"]["csp"])
        main_win = conf["app"]["windows"][0]
        self.assertIs(main_win["allowLinkPreview"], False)
        self.assertIs(main_win["disableInputAccessoryView"], True)
        self.assertEqual(main_win["scrollBarStyle"], "fluentOverlay")
        permissions = {}
        for file in (core / "capabilities").glob("*.json"):
            capability = json.loads(file.read_text())
            self.assertEqual(capability["windows"], ["main"])
            for os_name in capability["platforms"]:
                permissions.setdefault(os_name, set()).update(capability["permissions"])
        for os_name, grants in permissions.items():
            self.assertEqual("core:app:allow-exit" in grants, os_name == "android")
            mobile = os_name in {"android", "iOS"}
            self.assertEqual("haptics:allow-impact-feedback" in grants, mobile)
            self.assertEqual("core:window:allow-set-theme" in grants, not mobile)
            self.assertEqual("core:webview:allow-set-webview-zoom" in grants, not mobile)
        self.assertEqual(set(permissions), {"android", "iOS", "macOS", "linux", "windows"})

    def test_adapt_preserves_existing_sigrid_ui(self):
        (self.target / "src").mkdir(parents=True)
        host = {"package.json": '{"dependencies":{"@acaprino/sigrid":"existing"}}',
                "src/main.tsx": "<ImagoShell />", "src/app.css": "@import 'theme.css'"}
        for path, content in host.items():
            (self.target / path).write_text(content)
        files = json.loads(self.scaffold("adapt", ui="sigrid"))["written"]
        self.assertIn("src-tauri/src/sigrid.rs", files)
        self.assertTrue(all(path.startswith("src-tauri/") for path in files))
        for path, content in host.items():
            self.assertEqual((self.target / path).read_text(), content)

    def test_only_sigrid_replaces_the_default_ready_command_on_mobile(self):
        for ui in ("web", "sigrid"):
            for mode in ("adapt", "new"):
                with self.subTest(ui=ui, mode=mode):
                    self.target = self.root / f"{ui}-{mode}"
                    self.scaffold(mode, ui=ui)
                    lib = (self.target / "src-tauri/src/lib.rs").read_text()
                    command = "#[tauri::command]\nasync fn app_ready("
                    self.assertEqual(lib.count(command), 1)
                    self.assertEqual("#[cfg(not(mobile))]\n" + command in lib, ui == "sigrid")
                    self.assertEqual("sigrid::app_ready" in lib, ui == "sigrid")

    def test_adapt_does_not_change_host(self):
        self.target.mkdir()
        (self.target / "package.json").write_text('{"name":"existing"}')
        result = json.loads(self.scaffold("adapt"))
        self.assertTrue(all(path.startswith("src-tauri/") for path in result["written"]))
        self.assertEqual((self.target / "package.json").read_text(), '{"name":"existing"}')

    def test_adapt_refuses_incompatible_or_ambiguous_hosts_before_writing(self):
        self.target.mkdir()
        package = self.target / "package.json"
        api, cli = "@tauri-apps/api", "@tauri-apps/cli"
        for ui in ("web", "sigrid"):
            for manifest in (
                {"dependencies": {api: "3.0.0-alpha.4"}},
                {"dependencies": {api: "^2"}, "devDependencies": {cli: "~3.0.0"}},
                {"peerDependencies": {api: "^2 || ^3"}},
                {"optionalDependencies": {api: "1.x"}},
                {"devDependencies": {cli: "next"}},
                {"dependencies": {"bridge": "npm:@tauri-apps/api@^3"}},
                {"dependencies": {api: "workspace:*"}},
                {"dependencies": {api: "^3"}, "peerDependencies": {api: "^2"}},
            ):
                with self.subTest(ui=ui, manifest=manifest):
                    original = json.dumps(manifest)
                    package.write_text(original)
                    self.scaffold("adapt", ui=ui, expected=3)
                    self.assertEqual(list(self.target.iterdir()), [package])
                    self.assertEqual(package.read_text(), original)

    def test_adapt_checks_the_direct_npm_resolution_and_preserves_a_v2_host(self):
        self.target.mkdir()
        api = "@tauri-apps/api"
        package = self.target / "package.json"
        package.write_text('{')
        self.scaffold("adapt", expected=3)
        original = json.dumps({"dependencies": {api: "^2.12.0"}, "peerDependencies": {api: ">=2 <3"}})
        package.write_text(original)
        lock = self.target / "package-lock.json"
        for data in ({"dependencies": {api: {"version": "1.5.0"}}},
                     {"packages": {"node_modules/" + api: {"version": "3.0.0-alpha.4"}}}):
            lock.write_text(json.dumps(data))
            self.scaffold("adapt", expected=3)
            self.assertFalse((self.target / "src-tauri").exists())
        stable = json.dumps({"packages": {"node_modules/" + api: {"version": "2.12.4"}}})
        lock.write_text(stable)
        self.scaffold("adapt")
        self.assertEqual(lock.read_text(), stable)
        self.assertEqual(package.read_text(), original)
        self.assertTrue((self.target / "src-tauri/Cargo.toml").is_file())

    def test_invalid_package_and_conflicts_do_not_write_partial_core(self):
        for identifier in ("com.class.studio", "org.bad-name", "org.0test"):
            self.scaffold(identifier=identifier, expected=2)
            self.assertFalse(self.target.exists())
        self.target.mkdir()
        (self.target / "src").write_text("file, not directory")
        self.scaffold(expected=3)
        self.assertFalse((self.target / "src-tauri").exists())

    @unittest.skipIf(os.name == "nt", "Windows symlinks require Developer Mode")
    def test_refuses_linked_source_directory(self):
        self.target.mkdir()
        (self.target / "src").symlink_to(self.root, target_is_directory=True)
        self.scaffold(expected=3)
        self.assertFalse((self.root / "main.ts").exists())
        self.assertFalse((self.target / "src-tauri").exists())

    def test_android_insets_install_is_idempotent_and_refuses_drift(self):
        self.check_installer("web")

    def test_sigrid_installs_bar_bridge_once_and_refuses_drift(self):
        self.check_installer("sigrid")

    def check_installer(self, ui):
        self.scaffold(ui=ui)
        core = self.target / "src-tauri"
        script = core / "android/install-insets.mjs"
        main = core / "gen/android/app/src/main/java/app/test/studio/MainActivity.kt"
        main.parent.mkdir(parents=True)
        original = """package app.test.studio

import android.os.Bundle
import androidx.activity.enableEdgeToEdge

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
  }
}
"""
        for newline in ("\n", "\r\n"):
            main.write_bytes(original.replace("\n", newline).encode())
            self.run_node(script)
            installed = main.read_bytes()
            self.assertEqual(installed.count(b"setOnApplyWindowInsetsListener"), 1)
            self.assertEqual(installed.count(b"setWindowInsetsAnimationCallback"), 1)
            self.assertIn(b"OVER_SCROLL_NEVER", installed)
            self.assertEqual(installed.count(b"fun applySigridBars("), int(ui == "sigrid"))
            self.assertEqual(installed.count(b"fun releaseSigridSplash("), int(ui == "sigrid"))
            self.assertIn(b"setInsets(paid, androidx.core.graphics.Insets.NONE)", installed)
            self.assertIn(newline.encode() + b"    val content", installed)
            self.run_node(script)
            self.assertEqual(main.read_bytes(), installed)
        # Design B (edge-to-edge under transparent bars) is also idempotent and injects CSS safe vars.
        main.write_bytes(original.encode())
        self.run_node(script, "--design=b")
        design_b = main.read_bytes()
        self.assertIn(b"--safe-top", design_b)
        self.assertIn(b"setWindowInsetsAnimationCallback", design_b)
        self.run_node(script, "--design=b")
        self.assertEqual(main.read_bytes(), design_b)
        main.write_text(original.replace("    enableEdgeToEdge()", "    installMyOwnInsets()"))
        before = main.read_bytes()
        self.run_node(script, expected=1)
        self.assertEqual(main.read_bytes(), before)

    def test_ios_bridge_install_is_idempotent_and_refuses_drift(self):
        self.scaffold(ui="sigrid")
        core = self.target / "src-tauri"
        script = core / "ios/install-ios.mjs"
        sources = core / "gen/apple/Sources/my_studio"
        sources.mkdir(parents=True)
        self.run_node(script)
        dest = sources / "SigridIosBridge.swift"
        self.assertTrue(dest.is_file())
        bridge = dest.read_bytes()
        self.assertIn(b"sigrid_ios_set_system_bars", bridge)
        self.assertIn(b"allowsBackForwardNavigationGestures = false", bridge)
        self.assertIn(b"scrollView.bounces = false", bridge)
        self.assertIn('default = ["ios-bridge"]', (core / "Cargo.toml").read_text())
        # Idempotent second run.
        self.run_node(script)
        self.assertEqual(dest.read_bytes(), bridge)
        # Refuses unexpected drift.
        dest.write_text("// custom edit\n")
        self.run_node(script, expected=1)
        self.assertEqual(dest.read_text(), "// custom edit\n")

    @unittest.skipIf(os.name == "nt", "POSIX fixtures")
    def test_android_check_validates_jdk_and_requested_abi(self):
        for name in ("bin/java", "bin/javac", "bin/rustup"):
            path = self.root / name
            path.parent.mkdir(exist_ok=True)
            out = {"java": 'openjdk version "21.0.2"', "javac": "javac 21.0.2", "rustup": "aarch64-linux-android"}
            path.write_text("#!/bin/sh\necho '" + out[path.name] + "'\n")
            path.chmod(0o755)
        for name in ("platforms/android-37/android.jar", "build-tools/36/aapt2", "platform-tools/adb",
                     "source.properties", "toolchains/llvm/prebuilt/linux-x86_64/bin/clang"):
            file = self.root / name
            file.parent.mkdir(parents=True, exist_ok=True)
            file.touch()
        env = dict(os.environ, JAVA_HOME=str(self.root), ANDROID_HOME=str(self.root),
                   NDK_HOME=str(self.root), PATH=str(self.root / "bin"))
        script = STARTER / "scripts/check-android.mjs"
        self.assertTrue(json.loads(self.run_node(script, "--target", "aarch64", env=env))["ok"])
        self.assertEqual(json.loads(self.run_node(script, env=env, expected=1))["missing"],
                         ["Rust target x86_64-linux-android"])
        (self.root / "bin/javac").unlink()
        self.assertIn("JDK 17+", json.loads(self.run_node(script, env=env, expected=1))["missing"])
        self.run_node(script, "--target", "unknown", env=env, expected=2)
