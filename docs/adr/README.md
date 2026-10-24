# Architecture Decision Records

Architecture decision records capture significant technical decisions, their context, and their
consequences.

## Adding a record

Copy [the template](template.md) to a kebab-case file named after the decision, such as
`gateway-csrf.md`. List it under Proposed here, and move it to Accepted when it is adopted. The
documentation site groups records by the `status` in their front matter, so update it too. List
the project and library folders the decision is about in `affects`, such as `projects/gateway`, so
that the record and their pages link to each other; leave it empty for a decision about the whole
repository.

## Accepted

- [Java BUILD files](java-build-files.md) generates Java `srcs`, `deps`, and `exports` with Gazelle,
  checked in CI.
- [Chat work delivery](chat-work-delivery.md) runs chat work after commit and marks failed work
  `FAILED` instead of leaving it `PENDING`.
- [Front-end tests in Bazel](frontend-tests-in-bazel.md) runs Vitest without per-file isolation on
  one worker for each Bazel test, so front-end tests run beside other tests.
- [Slate local service](slate-local-service.md) has one local process own Slate's database, with the
  window and agents as its clients.
- [Frontend routing](frontend-routing.md) routes frontend apps with TanStack Router, with
  file-based routes and validated params.

## Proposed

- [TypeScript BUILD files](typescript-build-files.md) generates TypeScript `srcs` and `deps` for
  web, Node, and e2e packages with Aspect's Gazelle runner, checked in CI.
- [Edge gateway](gateway.md) decides where platform security boundary controls live and the
  minimum shape of each.
- [Gateway CSRF](gateway-csrf.md) keeps session-backed validation with a fetched token.
- [Identity provider](identity-provider.md) sets the requirements for an external identity
  provider and leaves the choice between Auth0, WorkOS AuthKit, and Keycloak open.
