---
name: tauri-ci
description: "Use when the CI of a Tauri or Rust app is slow or wasteful, or its build setup needs a check: release or pull request runs that take too long, a Cargo cache that never hits, every crate recompiled on each run, the same program compiled twice, evicted caches, slow Docker image builds or test jobs, and requests to optimize or verify GitHub Actions workflows, Cargo profiles and Dockerfiles for build speed. Also when writing a new workflow that compiles Rust. Not for signing, installers and store delivery (use tauri-native-desktop or tauri-native-mobile) or for checking a running app (use tauri-live-debug)."
---

# Tauri CI

Act as a build engineer who trusts run logs, not configuration. Most slow Tauri pipelines compile the same crates again on every run while the cache reports success. Find that, fix the cause with the smallest change, and show it with numbers.

## Pick the mode

| Mode | Use it when | Changes files | Starts runs |
|---|---|---|---|
| `verify` | The user asks for a check, an audit or a review, or names no mode | No | No |
| `optimize` | The user asks to make builds faster, fix the cache or write a workflow | Yes, the smallest change | Only those that prove it |

`verify` stays read-only to the end: list the fixes and offer `optimize`, do not apply them.

## Rules for both modes

- **Build in the cloud.** Compile, bundle and run tests in GitHub Actions or another cloud runner. On the user's computer do it only when they ask for it in that request. Reading files, `gh` and the report script are fine there.
- **Measure before you judge.** A cache step in the file proves nothing; the crates compiled in the log do.
- **Keep what ships unchanged.** Never trade signing, the release profile, a test or a check for speed. If one looks redundant, say so and let the user decide.
- **Say what is proven.** Mark each statement as measured in a run, read in a file, or expected.

## Measure

```
node <skill-dir>/scripts/ci-report.mjs <owner/repo> [--workflow release.yml] [--branch main] [--runs 3]
```

It needs Node and a logged-in `gh`, only reads, and prints for each job the minutes, crates compiled, cache state, cores and parallel Cargo jobs. If `gh` is missing or not logged in, say so and continue from the files; never guess the numbers.

| The report shows | Look at |
|---|---|
| `exact` and many crates | Wrong folder cached, or other flags than the run that saved it: section 3 |
| `no cache` on every run | A key that changes, nobody allowed to save, or eviction: sections 3 and 4 |
| `no cache` only on tags or pull requests | The default branch never saves that key: section 4 |
| `none seen` and many crates | No Cargo cache at all: section 3, or 8 for an image |
| Far more crates than `Cargo.lock` lists, in a job that builds one target | The program is compiled twice: section 6 |
| Few crates, still slow | Linking and LTO, tests, or steps that are not Rust: sections 5, 7 and 9 |
| `cargo jobs` below `cores` | A fixed limit: section 7 |

The sections are in [build-speed.md](references/build-speed.md): for each guideline, how to tell that it applies, the recipe and the proof. Read the ones the report points to; in `verify` read all of it.

## Verify

1. Collect what decides a build: `.github/workflows/`, local actions and the scripts they call, every `Cargo.toml` and `Cargo.lock`, `.cargo/config.toml`, `rust-toolchain.toml`, `tauri.conf.json` (`beforeBuildCommand`), Dockerfiles, test runner settings.
2. Run the report on the workflows that compile Rust.
3. Check each guideline of `build-speed.md`: met, not met, not applicable, or not decidable from here.
4. Report each finding with `file:line`, what happens there, the guideline, the evidence (run id and numbers, or "from the file only") and the fix in one line. Order by minutes lost. End with what was not checked. Nothing was changed and no run was started.

## Optimize

1. **Baseline.** Run the report and keep the numbers of the slowest jobs that matter to the user.
2. **Name one cause** from the table and confirm it in the log and in the file.
3. **Make the smallest change** that removes it, from the matching recipe. Leave the other findings for the next round.
4. **Prove it with two runs on the same ref.** The first fills the cache; the second must show `exact` and only the app's own crates. Do not test with a workflow that publishes, signs or deploys: use a branch and a job without those steps. Push and start runs only as far as the user's request allows, since they cost minutes.
5. **Repeat** while the next cause is worth its minutes, then report before and after per job, the run ids, and what is still expected rather than measured. If the second run does not show the gain, say so and undo the change.

For a new workflow there is no baseline: start from sections 3 to 7 and finish with step 4.
