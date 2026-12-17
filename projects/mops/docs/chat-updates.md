# Chat updates

The app subscribes to `chatUpdated(id: ID!)` using `graphql-transport-ws`. Each
connection receives the current chat, then the whole chat again after each saved
change commits, so a reconnecting app catches up. The app stays subscribed to a
chat until another chat is selected, a new chat is started, or the view
unmounts.

A reply arrives as one complete message when the model finishes, not word by
word.

## WebSocket path

The app opens the socket at `/api/graphql`, the same path as its HTTP GraphQL
requests. The Vite dev server, the app's nginx image, and the
[edge gateway](../../gateway/README.md#routes) route both the same way, and Mops
applies the same identity token rules to both. Direct local development uses
the development identity.

## Allowed origins

Mops accepts a browser's WebSocket handshake when its `Origin` names the address
Mops was called at. A proxy that replaces `Host` breaks that match, and Mops
refuses the handshake with 403.

Wherever such a proxy sits in front of Mops, set
`SPRING_GRAPHQL_CORS_ALLOWED_ORIGIN_PATTERNS` to the origins that browsers load
the app from, such as `https://lab.example.com`. Separate several origins with
commas. Once it is set, Mops also refuses HTTP GraphQL requests from a browser
origin that is not listed.

The repository's local stacks need no extra setting. The gateway stack and the
end-to-end tests set it themselves, and the dev server keeps the browser's
`Host`.

See [WebSockets](../../gateway/docs/websockets.md#origin-check-in-mops) for how
the check behaves behind the gateway.
