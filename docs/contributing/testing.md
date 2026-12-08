# Testing

See [coverage](../platform/coverage/README.md) for how coverage is collected and how to read it.

## Test pyramid

- Unit test the behavior of every unit with logic, so that most behavior is
  checked by fast, focused tests.
- Add an integration test, such as a Spring context or Testcontainers test,
  only for what unit tests cannot cover, such as SQL, migrations, transactions,
  sessions, security wiring, and wire protocols like GraphQL and HTTP, so that
  slow tests cover only what needs real infrastructure.
- Cover the happy paths that an artifact, such as a service or an app, is meant
  to perform with functional tests through its public interface, so that a
  major refactor inside it stays safe.
- Keep end-to-end tests to the most important happy paths that cross artifact
  boundaries, so that the end-to-end suite stays small and stable.
- Test every behavior your code adds, not the framework's, at each level that
  needs it, and state the expected value directly, so that each test shows why
  it exists and fails only when that behavior changes.
- Test a unit through the public contract its production consumers use, and
  widen its visibility only for a test when that contract is hard to exercise,
  so that the code does only what its consumers need and tests do not pin
  internals nothing requires.
- Add a prop, parameter, option, or branch only when a production consumer uses
  it, so that production code holds no path that only tests take. The one
  exception is a clock, such as a Java `Clock`, that tests pass in to fix the
  time. Where fake timers can fix the time, as in TypeScript, use them instead
  of an optional `now` prop.

## Layout

- Write a test as arrange, act, and assert, separated by blank lines, and make
  each step one thing you could name in a few words, so that a reader sees what
  the test does before reading how.

## Java tests

Use a Mops mapper or mutation test, such as
[`LineItemMapperTest`](../../projects/mops/service/src/test/java/lab/mops/core/api/gql/lineitem/LineItemMapperTest.java),
as the reference.

- Extend `lab.test.TestBase` and generate values inside each test with its
  `random*()` and `fixedClock()` helpers, so that each test owns its data.
  Keep static state for infrastructure a Spring context needs, such as a
  container.
- Name test methods `subject_condition_outcome`, such as
  `login_withWrongPassword_redirectsToError`, so that a failure says what broke.

## Bazel test targets

[Gazelle](../platform/tools/gazelle.md) generates one `java_test_suite` per test package,
named after the directory.

- Annotate a test class that starts Docker containers with
  `@lab.test.RequiresDocker`, so that Gazelle gives it its own target tagged
  `requires-docker` and `requires-network`, and Docker-free hosts can still run
  the rest of the package.
- Tag a suite `requires-network` when its tests bind or connect to sockets, so
  that the sandbox allows it. Tag the whole suite rather than splitting it.
- Put test helpers that several packages share in their own package under
  `src/test`, with no tests, so that other tests depend on its
  `<name>-test-lib` target, such as
  `//libs/test/src/test/java/lab/test:test-test-lib`.

## Frontend tests

- Import `render`, `screen`, `userEvent` and the Vitest API from
  [`@lab/test-utils`](../../libs/test-utils/src/index.ts), so that every
  component renders inside the same Mantine, modal, router and Apollo providers.
  Pass `mockedProvider`, `route` and `path` to `render` for Apollo mocks and
  routing, and `wrapper` for any other provider.
- Test routing in an app on TanStack Router by rendering a new router on memory
  history in each test, as Slate's
  [`App.test.tsx`](../../projects/slate/app/src/App.test.tsx) does, so that no
  test sees another's history. The `route` and `path` options render React
  Router, which TanStack Router apps do not use.
- Build an app's `vite.config.ts` with `mergeConfig(bazelVitestConfig(), ...)`
  imported from [`@lab/vitest-config`](../../tools/bazel/vitest/config.ts), and
  add `//tools/bazel/vitest:test_config` to the app's `data`, so that test
  discovery, coverage and the shared setup stay the same in every app.
  Point `setupFiles` at an app setup file only for app-specific mocks, as Mops
  does; `@lab/test-utils/setup` runs before it.
- Mock a module with `vi.mock` only in a setup file, and reset the mock's state
  after each test, as the Mops Statsig mock does, so that a test never sees
  another file's mock. Test files in a worker share loaded modules, so a module
  that an earlier file loaded keeps that file's version of its imports. ESLint
  rejects `vi.mock` and `vi.doMock` in test files.
- Create spies and stubs with `vi.spyOn`, `vi.stubGlobal` and `vi.stubEnv`
  inside a test or a `beforeEach`, because Vitest restores them before every
  test. The shared setup also unmounts rendered components, switches back to
  real timers and clears `localStorage` and `sessionStorage` after each test.
- Reset any other state you change, such as a `vi.fn` implementation or a
  window property, in an `afterEach`, so that a test passes whichever file ran
  before it.
- Make window patches in a setup file safe to repeat, because the setup file
  runs again before each test file against the same window.
- Run the tests in shuffled file orders after you change shared test setup or
  add state that tests share, so that a test that passes only after another
  file runs fails now, not when a new file changes the order:

  ```bash
  bazel test --runs_per_test=4 $(bazel query 'attr(generator_function, "^(fe_app|vitest_run)$", kind(js_test, //...))')
  ```

  Bazel numbers the runs 1 to 4 in `TEST_RANDOM_SEED`, and
  `bazelVitestConfig` shuffles each shard's files with that seed; without a
  seed, the order stays fixed. The same seeds give the same orders, so pass
  `--test_env=TEST_RANDOM_SEED=$RANDOM` in place of `--runs_per_test` for a new
  order. To repeat a failed order, pass the seed from the line
  `Running tests with seed` in its test log.

## Node tests

- Pass `environment: "node"` and `setupFiles: []` to `bazelVitestConfig` from
  `@lab/vitest-config` for code that runs in Node, as the
  [Slate service](../../projects/slate/service/vite.config.mts) does, so that no
  setup expects a DOM. The shared `@lab/test-utils/setup` then does not run.
