Shared: token creation and hashing (Node `crypto`, only hashes are stored). Every file starts with `import "server-only"`.

- `createToken()` returns `{ token, hash }`: 32 random bytes as base64url (43 characters). The token is shown to the user once; only the hash is stored.
- `hashToken(token)` returns the SHA-256 hash (64 hex characters). Used on create and whenever a link is opened.
- `isWellFormedToken(value)` is true only for a string shaped like a token we create. Routes check it first and answer "not found" without a database lookup.

Tokens are never logged.

- `deriveShareToken(ownerToken)` makes the share token from the owner token and the server secret `SHARE_TOKEN_SECRET` (HMAC-SHA256, base64url, 43 characters). The same owner token always gives the same share token, so the owner can see the share link again later while only its hash is stored. It throws if the secret is missing or shorter than 32 characters. Changing the secret breaks every existing share link.
