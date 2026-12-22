# Build speed in CI

Each guideline says when it applies, what to do and how to prove it. Links lead to the documentation behind a statement, read in December 2026. **Measured** marks results from Tauri projects on GitHub's 2-core runners in the same month: they show the size of an effect, not a promise for another project.

## 1. Build in the cloud

**Applies when** a script, an instruction file or the agent is about to run `cargo build`, `cargo test`, `tauri dev`, `tauri build` or `docker build` on the user's computer without being asked to.

**Do.** Run it in a workflow. Give the workflow a `workflow_dispatch` trigger, so a branch can be built on request once the file is on the default branch. `tauri dev` compiles the Rust side as well: work in the app that is already running, or ask before starting it.

**Proof.** The result carries a run id.

## 2. Measure first

**Applies** always. Run `scripts/ci-report.mjs`, then read the log of the job in question:

```bash
gh run view <run> -R <owner/repo> --json jobs --jq '.jobs[] | [.databaseId, .name] | @tsv'
gh api repos/<owner/repo>/actions/jobs/<job>/logs > job.log
grep -E 'Finished|full match|No cache found|Cache Size' job.log   # where the time and the cache went
```

Log lines hold color codes: strip `\x1b\[[0-9;]*m` before a stricter pattern.

## 3. A key and a folder that match the build

**Applies when** the report shows `exact` or `no cache` with hundreds of crates, `Cargo.lock` is generated or ignored, the crate lives in `src-tauri` and the cache step has no `workspaces`, or a script builds in another folder (`CARGO_TARGET_DIR`, a copy of the sources).

**Do.** Commit `Cargo.lock`. Put the cache step after the toolchain and after anything that writes a manifest or a lockfile, and name the folder the build really writes to:

```yaml
- uses: Swatinem/rust-cache@d1527c8f67ef9af357290475d4af4b0fab8f12e0 # v2.9.3
  with:
    workspaces: src-tauri -> target
    key: android-ndk-${{ env.NDK_VERSION }} # only what rust-cache cannot see, such as the NDK
    save-if: ${{ github.event_name != 'pull_request' }}
```

- [rust-cache](https://github.com/Swatinem/rust-cache) builds the key from the job id, the OS, the Rust version, the manifests, the lockfile, and every variable whose name starts with `CARGO`, `CC`, `CFLAGS`, `CXX`, `CMAKE` or `RUST`. A build number in one of those makes a new key on each run.
- A `Cache Key` that ends in `da39a3ee`, the start of the SHA-1 of nothing, means that no manifest and no lockfile existed when the step ran.
- It saves nothing on an exact match. A cache first saved by a job that built less stays small: change `prefix-key` or delete the entry.
- It leaves out the workspace's own crates on purpose, so those compile on every run.
- When a script recreates the sources in a build folder, keep that folder's `target` and unpack with new file times (`tar -xmf`). Cargo compares file times: sources older than the kept output look already built.

**Proof.** The second run shows `exact` and only the app's own crates. **Measured:** with key and folder corrected, a job went from hundreds of crates on every run to a handful, in less than half the time. An Android release build with the same fault took about 40% less.

## 4. Who saves the cache

**Applies when** tags or new pull requests start with `no cache`, or the repository's caches are near the limit.

GitHub's [rules](https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching): a run reads caches of its own ref, of the default branch and, in a pull request, of the base branch. A tag therefore finds only what the default branch saved. A cache saved by a pull request serves that pull request alone, yet counts towards the repository's limit (10 GB by default); beyond it older entries are evicted, and an entry unused for 7 days goes too. Only trusted events such as `push`, `schedule` and `workflow_dispatch` can write to the default branch's caches.

**Do.** Do not save from pull requests (`save-if` above). Let one job on the default branch, on `push` or `schedule`, build what the tag builds: same target, same profile, same flags. The job id is part of the key, so use the same job, or give both the same `shared-key`.

```bash
gh cache list -R <owner/repo> --sort size_in_bytes --order desc --limit 30
gh cache list -R <owner/repo> --ref refs/heads/main
```

**Proof.** The second command lists the key, and the next tag or pull request shows `exact` or `partial`.

## 5. A profile for each purpose

**Applies when** `Cargo.toml` optimizes dependencies in the dev profile (`[profile.dev.package."*"]`), which helps the local app and slows every check, or when builds that nobody ships use fat LTO.

**Do.** Lint and test without debug info and without optimized dependencies. Cargo reads `debug` from a variable but has [no variable for package overrides](https://doc.rust-lang.org/cargo/reference/config.html#profile), so that one goes through `--config`, which wins over files and variables:

```yaml
env:
  CARGO_PROFILE_DEV_DEBUG: '0'
  CARGO_CHECKS_PROFILE: profile.dev.package."*".opt-level=0 # the CARGO prefix puts it in the cache key
steps:
  - run: cargo clippy --config "$CARGO_CHECKS_PROFILE" --all-targets --locked # pwsh: $env:CARGO_CHECKS_PROFILE
  - run: cargo test --config "$CARGO_CHECKS_PROFILE" --locked
```

For a release build that is only tested, on the job:

```yaml
env:
  CARGO_PROFILE_RELEASE_LTO: 'false'
  CARGO_PROFILE_RELEASE_CODEGEN_UNITS: '16'
```

What ships keeps the project's release profile. Keep optimized dependencies where the tests need them, such as image or crypto work.

**Proof.** Compare the same job with a cold cache before and after. **Measured:** lint and test jobs took about a third of the time on Linux and less than half on Windows.

## 6. Compile a program once

**Applies when** a `cargo build --release` or a frontend build runs before `tauri build`, or the log has two long `Finished` lines for one target.

`tauri build` runs `beforeBuildCommand` and compiles by itself, with the `tauri/custom-protocol` feature on. An earlier `cargo build` lacks that feature, so Tauri and all that depends on it compile again.

**Do.** Delete the earlier build. If it was there to check the lockfile, this does it without compiling:

```bash
cargo fetch --manifest-path src-tauri/Cargo.toml --locked
npm run tauri -- build
```

For several bundles of one program, compile once with `tauri build --no-bundle` and package with [`tauri bundle`](https://v2.tauri.app/distribute/). `cargo clippy` already does the work of `cargo check`. A lint and a test in one job do compile most crates once each: that is normal.

**Proof.** One long `Finished` line for each target. **Measured:** the second compilation was about a quarter of an installer job.

## 7. Use the cores that exist

**Applies when** `CARGO_BUILD_JOBS`, `--jobs` or a test worker count is a fixed number.

GitHub's [standard Linux and Windows runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners) have 4 cores for public repositories and 2 for private ones; `macos-latest` has 3. Cargo uses all of them by default. Add `- run: nproc` once, so the log says it.

**Do.** Remove the limit. Where fat LTO links run out of memory, limit that step alone. `cargo test` uses every core by default. [Vitest](https://vitest.dev/config/maxworkers) keeps one back, which on 2 cores leaves a single worker: pass `--maxWorkers=100%`. Read the total, not the time of single files: more workers than cores make each file look slower without changing the sum. If the summary says that nearly all the time is the tests themselves, more workers do not help: speed up the slowest files or split them over runners.

```yaml
strategy:
  matrix:
    shard: [1, 2]
steps:
  - run: npx vitest run --maxWorkers=100% --shard=${{ matrix.shard }}/2
```

A larger runner costs money: name the option, let the user choose.

**Proof.** `cargo jobs` is `default` or equals `cores`, and the total falls. **Measured:** on 2 cores, two Vitest workers took about 15% less than one, while 2, 3 and 4 finished within 6% of each other.

## 8. Docker images that keep their dependencies

**Applies when** a Dockerfile copies the sources before the first `cargo build`, the build has no `--cache-from`, or raising the version compiles everything again.

**Do.** Build the dependencies in a layer of their own that a version bump does not touch. Prepare its context with your own crates at a fixed version and empty sources:

```bash
mkdir -p deps/src
for file in Cargo.toml Cargo.lock; do
  sed '/^name = "my-app"$/{n;s/^version = .*/version = "0.0.0"/}' "$file" > "deps/$file"
done
echo 'fn main() {}' > deps/src/main.rs # in a workspace: every own crate, an empty src/lib.rs for libraries
```

```dockerfile
FROM rust:<pinned version> AS build
WORKDIR /src
COPY deps/ ./
RUN cargo build --release --locked
COPY Cargo.toml Cargo.lock ./
COPY src ./src
RUN cargo build --release --locked
RUN ./target/release/my-app --version | grep -F my-app
```

The version 0.0.0 also stops Cargo from taking the empty program for the real one, and the last line proves it. Give other slow stages, such as a C++ library at a pinned commit, a stage of their own, and copy what rarely changes into the final image before the app.

A fresh runner has no layers, so keep them in a [registry cache](https://docs.docker.com/build/cache/backends/registry/). `mode=max` is needed: the default stores only the layers of the final image.

```yaml
permissions:
  contents: read
  packages: write
steps:
  - env:
      GH_TOKEN: ${{ github.token }}
      IMAGE: ghcr.io/<owner>/<image>
    run: |
      docker login ghcr.io -u "$GITHUB_ACTOR" --password-stdin <<<"$GH_TOKEN"
      docker build -t "$IMAGE:$GITHUB_SHA" \
        --cache-from "type=registry,ref=$IMAGE:buildcache" \
        --cache-to "type=registry,ref=$IMAGE:buildcache,mode=max,compression=zstd,ignore-error=true" .
```

The default `docker` driver does this only with the containerd image store, which was active on the `ubuntu-26.04` runner; elsewhere add `docker/setup-buildx-action`. Pull requests from forks cannot write packages: give them `--cache-from` only.

**Proof.** Build on a new runner with a raised version: the dependency layers show `CACHED` and only your own crates compile. **Measured:** that second build took about an eighth of the first, and storing the cache about 4% of the first.

## 9. Compile less

**Applies when** the toolchain is a bare `stable`, or `tests/` holds dozens of files.

**Do.** Pin the Rust version in `rust-toolchain.toml`: it is part of the cache key, so each new `stable` rebuilds everything on a day nobody chose. Put the NDK version in the key.

Every file directly in `tests/` is [a program of its own](https://doc.rust-lang.org/cargo/reference/cargo-targets.html#integration-tests) to compile and link. Group them in one:

```toml
[package]
autotests = false

[[test]]
name = "all"
path = "tests/all.rs"
```

```rust
// tests/all.rs
// Shared helpers stand here once; the other files use `crate::common`.
mod common;

mod admin;
mod login;

#[test]
fn every_test_file_is_listed() {
    let listed = include_str!("all.rs");
    for entry in std::fs::read_dir(concat!(env!("CARGO_MANIFEST_DIR"), "/tests")).unwrap() {
        let file = entry.unwrap().file_name().into_string().unwrap();
        let Some(name) = file.strip_suffix(".rs") else {
            continue;
        };
        assert!(
            name == "all" || listed.contains(&format!("\nmod {name};\n")),
            "tests/{file} does not run: add `mod {name};` to tests/all.rs"
        );
    }
}
```

The last test matters: with `autotests = false` a file that nobody lists is skipped in silence. `cargo test` now runs all of them in one process, so tests that change environment variables or other global state need `cargo nextest`, which gives each test a process. A file with a `[[test]]` of its own stays out: add its name next to `all` in the test. The test looks for whole lines with LF ends: keep each `mod` alone on its line, and put `*.rs text eol=lf` in `.gitattributes`, since a Windows checkout can write CRLF.

**Proof.** The number of tests is the same as before plus the new one, and the compile step is shorter. **Measured:** in a workspace with more than a hundred test programs the compile step fell to about a third, while running the tests took no less time.

## 10. Leave local tricks local

**Applies when** someone proposes another linker, Cranelift, a RAM disk or incremental builds for CI.

- `lld` is already the default linker on `x86_64-unknown-linux-gnu` [since Rust 1.90](https://blog.rust-lang.org/2025/09/01/rust-lld-on-1.90.0-stable/).
- `rust-cache` sets `CARGO_INCREMENTAL=0`: a clean runner has no earlier state to use.
- Cranelift needs nightly and is meant for debug builds. It helps the edit and run loop, not a release.
- Splitting crates or removing dependencies takes evidence: run `cargo build --timings` in the workflow, upload `target/cargo-timings/` and read which crate holds up the others.

**Proof.** None is needed for what you do not add. For anything else, two runs as below.

## 11. Prove it with two runs

Run the changed workflow twice on the same ref. The first fills the cache. The second must show `exact` and only the app's own crates; in an image, `CACHED` dependency layers. Compare it with an earlier run of the same job on the same runner type, warm against warm or cold against cold.

- A run that signs, publishes or deploys is not a test. Use a branch and a job without those steps.
- One faster run proves nothing: it may have found a cache that the next one misses.
- Check that the result is the same product: the same tests ran, the program starts, its size is in the usual range.
