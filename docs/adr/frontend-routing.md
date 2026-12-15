---
status: Accepted
date: 2026-12-15
owner: Jack Vincent
affects: [projects/slate, projects/mops, projects/wide]
---

# Frontend routing

## Context

A frontend app needs routing so that where the user is lives in the address: a reload, a link or
Back and Forward then return to the same place.

Mops and WIDE route with React Router, a choice made by use rather than recorded. Slate keeps its
view and open item in React state, so it has no addresses yet.

Slate runs in an Electron window as well as a browser, which brings needs that the earlier apps did
not have:

- The window has no address bar or Back and Forward buttons, so the app provides its own.
- Addresses come from the app itself, such as links between items and Copy link, rather than from a
  user typing them, so the app is better served by addresses checked when it is built than by
  strings it parses at run time.
- It renders only in the client, so a router's server rendering and data loading bring nothing.

React Router hands route and search params to components as strings outside its framework mode, and
does not validate search params in any mode.

## Decision

Frontend apps route with [TanStack Router](https://tanstack.com/router), following its defaults:

- Routes are file-based, with the route tree generated in the build, because the TanStack docs
  recommend it for most apps and are written for it.
- Each route declares and validates its path and search params, so that components read typed
  values, a link that does not match its route fails the type check, and a bad or stale address
  falls back to a working page instead of breaking a component.

This accepts two routers in the repository until Mops and WIDE move.

## Consequences

- An app's addresses survive a reload, a link and Back and Forward.
- Links between pages are checked by the type check.
- The build has to generate the route tree before it type-checks an app. Until that step exists in
  Bazel, routes are written in code.
- A server that serves an app answers every page path with it, so that a reload or pasted address
  loads the app.
- Tests of an app on TanStack Router render its router themselves rather than through
  `@lab/test-utils`, which wraps React Router.

## Alternatives considered

- **React Router in declarative or data mode.** Params are untyped strings that each component
  parses and checks.
- **React Router in framework mode.** Types path params but needs its Vite plugin and route modules
  in the build, and does not validate search params.
- **TanStack Router with routes written in code.** Needs no build step, but departs from the
  documented default and keeps the route tree by hand.
- **No router.** Each app would write its own matching, links and history handling.

## Reconsider when

- Generating the route tree in Bazel costs more than the routes it saves writing: keep routes in
  code.
- Moving Mops or WIDE finds something they need that TanStack Router lacks: decide whether they keep
  React Router.
- React Router validates search params outside framework mode: compare the two again before moving
  Mops and WIDE.

## References

- [TanStack Router: file-based routing](https://tanstack.com/router/v1/docs/framework/react/routing/file-based-routing).
- [TanStack Router: search params](https://tanstack.com/router/v1/docs/framework/react/guide/search-params).
- [React Router: picking a mode](https://reactrouter.com/start/modes).
