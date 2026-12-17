"""Contract tests for the Muro project archive, store layout, and host adapters."""
from __future__ import annotations

import json
import os
from pathlib import Path
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SLUG = "tauri-app-builder"
MCP_PACKAGE = "@hypothesi/tauri-mcp-server@0.13.3"
HOSTS = (
    "claude-code",
    "codex",
    "antigravity",
    "opencode",
    "pi",
    "hermes",
    "vscode-copilot",
)
CAPABILITIES = (
    "tauri-live-debug",
    "tauri-native-desktop",
    "tauri-native-mobile",
    "tauri-starter",
)
DISCOVERY_ENTRIES = (
    "tauri-app-builder-starter",
    "tauri-app-builder-desktop",
    "tauri-app-builder-mobile",
    "tauri-app-builder-live-debug",
)
STARTER_ICONS = (
    "128x128.png",
    "128x128@2x.png",
    "32x32.png",
    "icon.ico",
    "icon.png",
)


class MuroProjectStoreTests(unittest.TestCase):
    def test_manifest_hints_do_not_claim_a_tauri_major(self) -> None:
        with zipfile.ZipFile(ROOT / f"{SLUG}.mp") as archive:
            rules = json.loads(archive.read("sources.json"))["stack"]["detectors"]
        hints = {(rule["file"], rule["contains"]) for rule in rules}
        self.assertIn(("src-tauri/Cargo.toml", "tauri"), hints)
        for package in ("@tauri-apps/api", "@tauri-apps/cli"):
            self.assertIn(("package.json", package), hints)
        for rule in rules:
            if rule["contains"] in ("tauri", "@tauri-apps/api", "@tauri-apps/cli"):
                self.assertEqual(rule["emits"], "stack:tauri")

    def test_mp_archive_structure_and_metadata(self) -> None:
        mp_file = ROOT / f"{SLUG}.mp"
        self.assertTrue(mp_file.is_file(), f"{SLUG}.mp must exist at repository root")

        with zipfile.ZipFile(mp_file) as archive:
            names = archive.namelist()
            first_info = archive.infolist()[0]
            mimetype = archive.read("mimetype").decode("ascii")
            meta = json.loads(archive.read("project.json").decode("utf-8"))
            sources = json.loads(archive.read("sources.json").decode("utf-8"))
            delivery = json.loads(archive.read("delivery.json").decode("utf-8"))
            entries = json.loads(archive.read("entries.json").decode("utf-8"))

        self.assertEqual(names[0], "mimetype")
        self.assertEqual(first_info.compress_type, zipfile.ZIP_STORED)
        self.assertEqual(mimetype, "application/vnd.muro.project+zip")
        self.assertFalse(any("/.git/" in name for name in names))
        self.assertFalse(
            any(name.startswith(f"inputs/{SLUG}/skills/tauri-starter/assets/imago") for name in names)
        )
        self.assertNotIn(f"inputs/{SLUG}/skills/tauri-live-debug/references/native-plugins-data.md", names)

        required_members = [
            "project.json",
            "sources.json",
            "delivery.json",
            "entries.json",
            "ROUTER.md",
            "guide-examples.json",
            "eval-cases.json",
            "records.json",
            "history.json",
            "CHANGELOG.md",
            f"inputs/{SLUG}/LICENSE",
            f"inputs/{SLUG}/shared/native-plugins.md",
            f"inputs/{SLUG}/skills/tauri-starter/scripts/instantiate.mjs",
            f"inputs/{SLUG}/skills/tauri-starter/scripts/check-android.mjs",
            f"inputs/{SLUG}/skills/tauri-starter/assets/core/_Cargo.toml",
            f"inputs/{SLUG}/skills/tauri-starter/assets/core/src/desktop.rs",
            f"inputs/{SLUG}/skills/tauri-starter/assets/web-native/ready.rs.inc",
            f"inputs/{SLUG}/skills/tauri-native-mobile/audit/versions-2026-12-12.json",
            f"inputs/{SLUG}/skills/tauri-starter/references/sigrid.md",
            f"inputs/{SLUG}/skills/tauri-starter/assets/sigrid/src/NativeRoot.tsx",
            f"inputs/{SLUG}/commands/bridge.md",
            f"inputs/{SLUG}/commands/build.md",
            f"inputs/{SLUG}/commands/debug.md",
            f"inputs/{SLUG}/commands/verify.md",
            f"release/{SLUG}/GUIDE.html",
            f"release/{SLUG}/NOTICE.md",
            f"release/{SLUG}/LICENSES/{SLUG}.txt",
            f"release/{SLUG}/adapters/hermes-mcp/mcp.json",
            *[f"capabilities/{cap}.md" for cap in CAPABILITIES],
            *[f"inputs/{SLUG}/skills/tauri-starter/assets/core/icons/{icon}" for icon in STARTER_ICONS],
            *[f"release/{SLUG}/adapters/{host}/INSTALL.md" for host in HOSTS],
        ]
        for member in required_members:
            self.assertIn(member, names, member)

        self.assertEqual(meta["slug"], SLUG)
        self.assertEqual(meta["name"], "Tauri App Builder")
        self.assertRegex(meta["version"], r"^[0-9]+\.[0-9]+\.[0-9]+$")
        self.assertEqual(
            meta["repository"],
            {
                "url": "https://github.com/acaprino/tauri-app-builder",
                "branch": "main",
                "tag_prefix": f"{SLUG}-v",
            },
        )
        self.assertEqual(sources["plugin"]["slug"], SLUG)
        self.assertEqual(sources["plugin"]["version"], meta["version"])
        self.assertEqual(sources["plugin"]["install_policy"], "confirm")
        self.assertEqual(sources["sources"][0]["pin"], "static")
        self.assertNotIn("release", sources["sources"][0])
        pin = sources["sources"][0]["commit"]
        self.assertRegex(pin, r"^[0-9a-f]{40}$")
        self.assertIn(
            "skills/tauri-starter/assets/core/icons/*",
            sources["sources"][0]["media_paths"],
        )

        self.assertEqual([e["name"] for e in entries["entries"]], list(DISCOVERY_ENTRIES))
        self.assertFalse(delivery.get("always_on"))
        self.assertFalse(delivery.get("hooks"))
        self.assertEqual(
            delivery["mcp_servers"],
            [
                {
                    "name": "tauri",
                    "source": SLUG,
                    "run": ["npx", "-y", MCP_PACKAGE],
                }
            ],
        )
        review = delivery["server_review"]
        self.assertEqual(review["judged_on"], {SLUG: pin})
        self.assertEqual(len(review["tools"]), 19)
        self.assertTrue(all(tool["fate"] == "registered" for tool in review["tools"]))

    def test_store_layout_marketplaces_and_mcp_adapters(self) -> None:
        for legacy in (
            "skills",
            "commands",
            "shared",
            "scripts",
            "docs",
            ".mcp.json",
            "CHANGELOG.md",
            ".claude-plugin/plugin.json",
            ".claude-plugin/icon.png",
            "dialoghi-wireframe.html",
        ):
            self.assertFalse((ROOT / legacy).exists(), f"Legacy path still present: {legacy}")

        claude_mp = json.loads((ROOT / ".claude-plugin" / "marketplace.json").read_text(encoding="utf-8"))
        self.assertEqual(claude_mp["name"], SLUG)
        self.assertEqual(claude_mp["plugins"][0]["source"], f"./{SLUG}/adapters/claude-code")

        codex_mp = json.loads((ROOT / ".agents" / "plugins" / "marketplace.json").read_text(encoding="utf-8"))
        self.assertEqual(codex_mp["name"], SLUG)
        self.assertEqual(codex_mp["plugins"][0]["source"]["path"], f"./{SLUG}/adapters/codex")

        for host in HOSTS:
            self.assertTrue((ROOT / SLUG / "adapters" / host / "INSTALL.md").is_file(), host)

        claude_mcp = json.loads(
            (ROOT / SLUG / "adapters" / "claude-code" / ".mcp.json").read_text(encoding="utf-8")
        )
        self.assertEqual(claude_mcp["mcpServers"]["tauri"]["command"], "npx")
        self.assertIn(MCP_PACKAGE, claude_mcp["mcpServers"]["tauri"]["args"])

        for rel_path in (
            f"{SLUG}/adapters/codex/mcp.json",
            f"{SLUG}/adapters/hermes-mcp/mcp.json",
            f"{SLUG}/adapters/antigravity/mcp_config.json",
        ):
            doc = json.loads((ROOT / rel_path).read_text(encoding="utf-8"))
            self.assertIn(MCP_PACKAGE, doc["mcpServers"]["tauri"]["args"], rel_path)

        vscode_mcp = json.loads(
            (ROOT / SLUG / "adapters" / "vscode-copilot" / "mcp.json").read_text(encoding="utf-8")
        )
        self.assertIn(MCP_PACKAGE, vscode_mcp["servers"]["tauri"]["args"])

        pi_mcp = (ROOT / SLUG / "adapters" / "pi" / "extensions" / "mcp.js").read_text(encoding="utf-8")
        self.assertIn(MCP_PACKAGE, pi_mcp)

        opencode_plugin = (ROOT / SLUG / "adapters" / "opencode" / "index.js").read_text(encoding="utf-8")
        self.assertIn(MCP_PACKAGE, opencode_plugin)

        workflow = (ROOT / ".github" / "workflows" / "release.yml").read_text(encoding="utf-8")
        self.assertIn("acaprino/muro/.github/workflows/project-store.yml@", workflow)

    def test_unpacked_muro_project_gate(self) -> None:
        project_env = os.environ.get("MURO_PROJECT")
        if not project_env:
            self.skipTest("MURO_PROJECT not set")

        unpacked = Path(project_env)
        meta = json.loads((unpacked / "project.json").read_text(encoding="utf-8"))
        sources = json.loads((unpacked / "sources.json").read_text(encoding="utf-8"))
        delivery = json.loads((unpacked / "delivery.json").read_text(encoding="utf-8"))

        self.assertEqual(meta["slug"], SLUG)
        self.assertEqual(meta["version"], sources["plugin"]["version"])
        self.assertEqual(sources["plugin"]["slug"], SLUG)
        for cap in CAPABILITIES:
            self.assertTrue((unpacked / "capabilities" / f"{cap}.md").is_file(), cap)
        self.assertEqual(len(delivery["server_review"]["tools"]), 19)
        self.assertTrue((unpacked / "release" / SLUG / "GUIDE.html").is_file())


if __name__ == "__main__":
    unittest.main()
