---
description: Make the CI builds of a Tauri or Rust project faster (optimize), or check their setup against the build-speed guidelines without changing anything (verify).
argument-hint: <optimize | verify> [workflow file]
---

Work on the project's CI builds: `$ARGUMENTS`. The first word is the mode; without one use `verify`. A workflow file limits the work to it. Follow the `tauri-ci` skill and its `references/build-speed.md`.

1. **Check the link.** `gh auth status` must succeed and the project must have a GitHub remote. If not, say what is missing: `verify` continues from the files alone, `optimize` stops, because it cannot measure.
2. **Measure.** Run the skill's `scripts/ci-report.mjs` for the repository and quote the minutes, crates, cache state, cores and parallel jobs of the jobs in scope.
3. **`verify`:** check workflows, Cargo profiles, Dockerfiles and test settings against each guideline. Report findings with `file:line`, evidence and a one-line fix, ordered by the minutes they cost. Change no file, start no run, and offer `optimize` at the end.
4. **`optimize`:** name the cause that costs most, make the smallest change that removes it, and prove it with two runs on the same ref: the second shows a full cache match and only the app's own crates. Then take the next cause.
5. **Report** the numbers before and after with their run ids, and mark what is expected but not measured.

Compile and test in the cloud, never on the user's computer unless they ask for it in this request. Do not use a workflow that signs, publishes or deploys as a test. Ask before pushing or starting runs that the request does not cover.
