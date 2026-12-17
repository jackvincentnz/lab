---
status: Proposed
date: 2026-09-26
owner: Jack Vincent
affects: [projects/gateway, projects/mops, libs/identity]
---

# Edge Gateway

## Context

Mops, Organizer, and the services that follow are private downstream services. Something must sit
in front of them and answer, for every public request, who the caller is and which tenant they
act for.

Six controls are involved:

1. Delegated authentication of public callers.
2. Browser session management.
3. The identity contract handed to downstream services.
4. Per-tenant IP allowlisting.
5. Access logging.
6. Per-tenant rate limiting.

Each could live in every downstream service or in one shared entry point. Duplicating them means
several implementations of the same security-sensitive logic, drift between them, and a wider
attack surface. This record decides where the controls live and the minimum shape of each.

## Decision

One edge gateway, built on Spring Boot and Spring Cloud Gateway, is the only public entry point.
All six controls live in it. Downstream services receive a small identity contract and own all
domain authorization.

### Routing

The public URL structure is not decided. The first iteration serves Mops at the root of one host
because it is the only service, so a prefix would buy nothing and would force the app to change
its base path. Path prefix per service, subdomain per service, and other layouts remain open.
Health endpoints are public.

### Authentication

The gateway is the only place public credentials are checked, so that private services never see
them. An external identity provider handles sign-in, MFA, social login, and enterprise federation,
so that the platform does not build them. The gateway owns the browser session, so that sessions
behave the same whichever provider signs users in.

API and MCP callers send access tokens from the provider. The gateway checks their issuer,
signature, expiry, and audience. Client registration and consent belong to the provider.

- **One MCP connector per product.** A product's audience is its exact MCP URL, set per
  environment, because Claude and ChatGPT bind a connection and its tokens to that URL. A token for
  one product is refused by another, and the product's API accepts the same audience.
- **The token names the tenant.** The provider puts the organization the user chose at sign-in or
  consent in the token, so that the gateway knows the tenant before it routes and a stolen token
  reaches one tenant. One connection therefore serves one tenant.
- **The platform decides access.** The gateway maps the provider's user and organization to a
  platform principal and tenant through a tenant service, and checks membership and the tenant's
  sign-in policy, so that access stays a platform decision whichever provider is chosen. It maps
  the public scopes a user consented to onto the scopes services check, limited by the user's role,
  so that a client cannot gain a service's scope by asking for it.

A membership or policy change should reach every session, token, and open socket within a bounded
time. The mechanism is decided with the tenant service, which is a separate decision.

### Sessions

Browser sessions are server-side, Redis-backed, and referenced by an opaque `HttpOnly`, `Secure`,
`SameSite=Lax` cookie. `Lax` because the provider's login callback is a cross-site navigation. A
provider that posts its callback would need the weaker `None`, so a redirect callback is preferred.

The cookie is the browser credential. Provider tokens stay in the gateway, so that browser
scripts cannot read them. A session acts for one tenant at a time, and the app sends the tenant it
expects with each request, so that a tab left on another tenant is refused rather than writing to
the wrong one. Switching tenant goes back through the provider for the new organization, which
may ask the user to sign in again to meet that tenant's policy.

Logout ends the gateway session and then the provider's, so that the provider's single sign-on
does not sign the user straight back in.

Session requests are CSRF-protected; see the [Gateway CSRF decision](gateway-csrf.md) for token
validation and delivery. WebSocket upgrades are proxied under the same rules.

### Downstream contract

The gateway resolves the caller, mints a short-lived identity token for the service it forwards
to, and sends it as `Authorization: Bearer <jwt>` in place of whatever the client sent. The token
is signed with the gateway's private key and carries:

| Claim               | Value                                                               |
| ------------------- | ------------------------------------------------------------------- |
| `iss`               | `lab-gateway`                                                       |
| `aud`               | The service, for example `mops`                                     |
| `sub`               | Principal UUID                                                      |
| `tenant`            | Active tenant UUID                                                  |
| `scope`             | Space-separated scopes, for example `mops:read mops:write`          |
| `amr`               | RFC 8176 authentication methods, such as `pwd` or `mfa`, when known |
| `iat`, `exp`, `jti` | Issued at, expiry, and a unique token ID                            |

One token grows by adding claims, so the contract extends without a new header per fact. Claims
describe how the caller was authenticated and what tenant they act under, which only the gateway
knows. Anything a service could look up by principal and tenant stays a lookup.

A downstream service verifies the signature, issuer, audience, and expiry against the JWK set the
gateway publishes, and trusts nothing else about the caller. Tokens name their key by `kid`, so
rotating a key is a gateway-only event. The signed token is the trust boundary between gateway and
service; private networking only limits who can present one.

### Per-tenant IP allowlisting

After authentication, the gateway checks the client IP against the tenant's CIDR allowlist held by
the tenant service. It is a tenant policy, not an edge defence, and tenants that enable it cannot
use clients on dynamic addresses. Hosted clients such as Claude and ChatGPT call from their
vendor's addresses, so a tenant chooses which of them to admit. Enforcement depends on a fixed
rule for trusting `X-Forwarded-For` behind the load balancer.

### Per-tenant rate limiting

Request quotas are tenant policy held by the tenant service and enforced at the gateway after
authentication, the same shape as the allowlist. Volumetric and abuse limiting stays at the edge
in front of the load balancer. The mechanism is a deferred decision.

### Access logging

One structured record per request: source IP, path, status, and a request ID forwarded to the
service, with `tenant_id`, `principal_id`, and authentication method present when the gateway
authenticated the caller. Tokens and cookies are never logged.

## First Iteration

The first iteration proves the path from public request to downstream service with the fewest
dependencies:

- The gateway authenticates configured in-memory users with Spring form login. Each user carries
  a principal, tenant, and scopes. No external provider, no tenant service.
- API clients send bearer tokens from one configured issuer, a mock OAuth2 server locally, so
  that API access can be tested before a provider is chosen. The audience `lab-gateway` stands in
  for Mops's MCP URL, a `tenant` claim stands in for the organization mapping, `amr` says `form`
  or `bearer`, and the token's scopes reach services unmapped.
- The gateway accepts one audience. It checks the audience per route once a second product is
  added.
- Allowlisting and rate limiting are not enforced.
- Routing to Mops, the signed identity token, CSRF, WebSocket proxying, and access logging are
  all in.

Provider sign-in replaces form login later. The gateway keeps owning the session, so that
downstream services and the identity token do not change.

## Out Of Scope

- Identity provider selection, which the [identity provider record](identity-provider.md) covers.
- Tenant service design.
- Whether the provider puts platform identifiers in its tokens, which would replace the mapping.
- Public URL structure, including subdomain per service.
- Hardening gateway-to-service trust beyond the signed token, such as mTLS.
- Per-tenant rate limiting mechanism.
- WAF, DDoS mitigation, and volumetric rate limiting, which belong in front of the load balancer.
- Service-to-service and background-job identity.

## Alternatives Considered

- **Each service implements the controls.** Rejected. Every service would carry its own OIDC
  client, session store, token validation, allowlist, and logging, with as many security postures
  as services.
- **Kong, NGINX, or Envoy.** Rejected for now. They handle routing and bearer validation, but
  tenant resolution and the downstream contract need custom logic, and the team's expertise is
  Spring.
- **Gateway as external authorization server.** Rejected. Issuing tokens to external clients,
  consent, and client management are a large surface the provider already supplies. The gateway
  still mints its own internal identity tokens.
- **Gateway owns the identity mapping.** Rejected. The gateway would grow into an identity system
  with its own admin surface.
- **Tenant in the URL**, as a path or subdomain per tenant. Rejected. One public URL serves every
  tenant, which is what a connector listing in Claude or ChatGPT takes by default. It would have
  named the tenant without the provider's help and let each browser tab hold its own tenant.
- **Tenant on each request**, with a token that names only the user, as Atlassian's MCP server
  does. Rejected. The gateway could not route by tenant without reading MCP request bodies, and a
  stolen token would reach every tenant the user belongs to. It would have let one connection
  serve several tenants without needing the provider's organization claim.
- **One MCP connector for the whole platform.** Rejected. It means fewer connections and one
  consent, but a token reaches every product. A bundle can be added later as its own connector
  without changing the existing ones.
- **Passing the provider's scopes to services.** Rejected. Provider scopes such as `openid` would
  reach services, a client could ask for any service scope by name, and renaming a service scope
  would break consents.

## Reconsider when

- No candidate provider can put the chosen organization in tokens from third-party consent:
  evaluate the tenant on each request.
- Users routinely work in several tenants at once: evaluate the tenant in the URL for the app, or
  the tenant on each request for MCP.
- Users connect several products together: evaluate a bundled connector beside the product ones.

## Consequences

Services get authentication, sessions, allowlisting, rate limiting, and access logging without
implementing any of them. Security-sensitive code exists once.

The gateway is on the path of every request and must scale horizontally. Redis is a second
availability dependency for browser sessions. A workload that captures a token can replay it to
the service until it expires, and custody of the gateway's private key decides who can mint one.
The tenant service becomes a dependency of every login and every new access token once it exists.

## References

- [RFC 8176: Authentication Method Reference Values](https://www.rfc-editor.org/rfc/rfc8176).
- [Claude: Authentication for connectors](https://claude.com/docs/connectors/building/authentication).
- [OpenAI Apps SDK: Authentication](https://developers.openai.com/apps-sdk/build/auth).
