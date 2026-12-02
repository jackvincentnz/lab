---
status: Proposed
date: 2026-12-01
owner: Jack Vincent
affects: [projects/mops, projects/organizer, projects/slate, projects/wide, libs/bubbles, libs/test-utils]
---

# TypeScript BUILD files

## Context

TypeScript BUILD files are written by hand. Web apps call [`fe_app`](../../tools/bazel/fe.bzl),
Slate's Node packages call [`node_ts_project`](../../tools/bazel/ts.bzl), and libraries call
`ts_project`. All of them glob their sources, but list deps by hand. A missing dep fails `tsc`, but
nothing reports an unused one, so they stay, as `clsx` does in Mops. E2E suites are passed to
Playwright as data, so nothing type-checks them.

The goal is the same as for [Java BUILD files](java-build-files.md): BUILD files that stay current
without editing, a CI check that fails when they do not, and less Bazel to write.

## Decision

Generate TypeScript targets with [Gazelle](../platform/tools/gazelle.md), using Aspect's prebuilt
runner and its JS extension, for web apps, Node packages, libraries, and e2e suites.
`//tools/gazelle:check` fails CI when it or the Java generator would change a BUILD file.

- Gazelle owns `srcs`, `deps`, and imported `assets` of each package's source and test targets, and
  the `npm_link_all_packages` of each workspace package.
- Each package has one source target, `src_ts`, and one test target, `test_ts`, the names `fe_app`
  already uses. A package with a second test group, such as Slate's extension bundle test, names it
  with a directive.
- Node packages map `ts_project` to `node_ts_project`. Web apps and libraries use `ts_project`, and
  so do e2e suites, because their specs run DOM code in the page.
- Deps used only at runtime, such as a package's `package.json`, migrations, and icons, are marked
  `# keep`, so that Gazelle leaves them.
- `fe_app` takes the generated targets and declares only the Vite and Vitest targets.
- Codegen, OCI images, Storybook, bundling, and Vite and Vitest config stay hand-written.
- The root maps `ts_project`, `js_library`, `js_binary`, `js_run_binary`, and `npm_package` to the
  repository's wrappers, so that Gazelle keeps the repository's loads.
- Directives, Gazelle's BUILD file comments, use the `# aspect:` prefix for JS, which the Java
  generator ignores. The root disables the language and each TypeScript package enables it.

Two prototypes back this. The [web prototype][web] generated Mops, the Organizer apps, and Bubbles.
Hand-written dep labels across the frontend BUILD files fell from 65 to 3. A clean Mops bundle took
25.9 s by hand and 26.0 s generated, and a component change ran the same actions. The [Slate
prototype][slate] generated the service, desktop, extension, and e2e packages, every Slate test
passed, and type-checking the e2e suite found a type error in its setup. In the web prototype and
Slate's service, adding, moving, and deleting files and changing imports needed only a Gazelle run,
and an unknown package failed Gazelle with its name. Neither prototype covered the WIDE and Slate
web apps, Slate's launcher, icons, and root package, `libs/test-utils`, `tools/bazel/vitest`, the
Mops and Organizer e2e suites, or CI timings.

## Consequences

- New imports add deps and deleted imports remove them, without editing BUILD files.
- E2E suites are type-checked.
- A new package needs a hand-written BUILD file with its directives before Gazelle fills it.
- BUILD files list every source file, a line each.
- The repository runs two generators: Aspect's prebuilt binary, downloaded per platform, and the
  Java one. Aspect's runner prints an `unknown directive` warning for each Java directive.
- Gazelle does not see deps that no source imports, such as Vite plugins, Vitest setup packages, and
  files read at runtime. They stay in `data` or are marked `# keep`.
- A package whose sources another package imports by relative path sets a visibility directive
  for its source target.
- `node_ts_project` adds Node types only when Gazelle has not.
- Bubbles needs its own `vite-env.d.ts` for CSS module types.

## Alternatives considered

- **Keep hand-written deps.** No new tool, but deps drift from imports, and generating them showed
  no build cost.
- **One package per directory.** Gazelle's default. Mops went from 2 targets to 19, needed
  hand-written lists for Vitest, Storybook, and GraphQL documents, and a type-check after an export
  change took 6.1 s instead of 3.1 s.
- **Leave Node packages hand-written.** Their deps drift the same way, and two conventions are
  harder to learn than one.
- **Build the JS extension into the Java Gazelle binary.** One generator and one check, but the
  extension needs Go 1.27, where this repository downloads 1.26.7, plus a Rust toolchain, an `llvm`
  module, and four `.bazelrc` settings.
- **A Gazelle language that writes `fe_app`.** The repository would own the import parsing and
  resolution that the extension already provides.

## Reconsider when

- The `tsc` action for one app's sources takes more than 10 seconds, where Mops takes under 2
  seconds: measure per-directory packages again on that app.
- The repository moves to Go 1.27: build the extension into `//tools/gazelle` to drop the second
  generator.
- Aspect's runner exits non-zero with `-mode=diff` from the command line when a BUILD file is stale:
  run the generators with it instead of `//tools/gazelle:check`.

## References

- [Aspect prebuilt runner](https://github.com/aspect-build/aspect-gazelle/blob/c1878a5332609645aa429bc881117be548f10285/prebuilt/README.md)
  and
  [JS/TS extension directives](https://github.com/aspect-build/aspect-gazelle/blob/c1878a5332609645aa429bc881117be548f10285/language/js/README.md),
  at the evaluated commit.
- [Gazelle directives](https://github.com/bazel-contrib/bazel-gazelle/blob/v0.54.0/gazelle-reference.md#directives).

[web]: https://github.com/jackvincentnz/lab/tree/spike/frontend-gazelle-js
[slate]: https://github.com/jackvincentnz/lab/tree/spike/slate-gazelle-ts
