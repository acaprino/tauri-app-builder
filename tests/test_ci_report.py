"""Tests of the tauri-ci report script: log parsing and its errors. They need Node, not gh or the network."""
from __future__ import annotations

import json
import os
from pathlib import Path
import shutil
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "skills" / "tauri-ci" / "scripts" / "ci-report.mjs"
NODE = shutil.which("node")
STAMP = "2026-01-01T00:00:00.0000000Z "


@unittest.skipUnless(NODE, "Node is required for the report script")
class CiReportTests(unittest.TestCase):
    def call(self, expression: str, *args: object) -> object:
        code = f"import * as report from {json.dumps(SCRIPT.as_uri())}; const args = {json.dumps(args)};"
        result = subprocess.run(
            [str(NODE), "--input-type=module", "-e", f"{code} console.log(JSON.stringify({expression}))"],
            text=True, capture_output=True, timeout=30, check=False,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        return json.loads(result.stdout)

    def read(self, *lines: str) -> object:
        return self.call("report.readLog(args[0])", "\n".join(STAMP + line for line in lines))

    def test_counts_crates_in_colored_plain_and_docker_logs(self) -> None:
        log = self.read(
            "\x1b[1m\x1b[92m   Compiling\x1b[0m serde v1.0.0",
            "    Checking my-app v0.1.0 (/home/runner/work/app)",
            "#17 5.599    Compiling tokio v1.2.3",
            "   Compiling the frontend",
        )
        self.assertEqual(log["crates"], 3)

    def test_reads_every_cache_state(self) -> None:
        rust_cache = 'Restored from cache key "v0-rust-job-Linux-x64-a-b" full match: '
        for line, state in (
            ("No cache found.", "no cache"),
            (rust_cache + "true.", "exact"),
            (rust_cache + "false.", "partial"),
            ("Cache hit for: linux-cargo-1", "exact"),
            ("Cache hit for restore-key: linux-cargo-", "partial"),
            ("Cache not found for input keys: linux-cargo-1", "no cache"),
            ("... Saving cache ...", "saved"),
            ("Cache saved with key: linux-cargo-1", "saved"),
        ):
            with self.subTest(line=line):
                self.assertEqual(self.read(line)["cache"], [state])
        self.assertEqual(self.read("Cache hit for: node-cache-Linux-x64-npm-1")["cache"], [])

    def test_reads_cores_and_jobs_only_where_the_log_states_them(self) -> None:
        log = self.read("##[group]Run nproc", "nproc", "##[endgroup]", "2", "  CARGO_BUILD_JOBS: 1")
        self.assertEqual((log["cores"], log["parallel"]), (2, ["1"]))
        log = self.read("##[group]Run nproc", "##[group]Run ./count.sh", "7", "cargo build --jobs 3")
        self.assertEqual((log.get("cores"), log["parallel"]), (None, ["3"]))

    def test_knows_the_standard_runners_only(self) -> None:
        for label, private, cores in (
            ("ubuntu-latest", True, 2),
            ("ubuntu-24.04-arm", False, 4),
            ("windows-2025", False, 4),
            ("macos-latest", True, 3),
            ("macos-15-intel", True, 4),
            ("self-hosted", True, None),
        ):
            with self.subTest(label=label):
                self.assertEqual(self.call("report.coresOfLabel(args[0], args[1]) ?? null", [label], private), cores)

    def test_explains_bad_arguments_and_a_missing_gh(self) -> None:
        for args, code, text in (
            ([], 2, "Usage:"),
            (["not-a-repository"], 2, "Usage:"),
            (["owner/repo", "--runs", "0"], 2, "--runs takes 1 to 20"),
            (["owner/repo"], 1, "gh) is missing"),
        ):
            with self.subTest(args=args):
                result = subprocess.run(
                    [str(NODE), str(SCRIPT), *args], env={**os.environ, "PATH": ""},
                    text=True, capture_output=True, timeout=30, check=False,
                )
                self.assertEqual(result.returncode, code, result.stderr)
                self.assertIn(text, result.stderr)


if __name__ == "__main__":
    unittest.main()
