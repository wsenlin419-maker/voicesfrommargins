# Secure Magazine Studio publishing

This branch adds an authenticated Cloudflare Worker for direct publication. Public GitHub Pages stays unchanged until the branch is approved and merged. No credentials are in the repository. The Worker serves the editor and proxies the actual public reader in the same-origin iframe. Every request must have Cloudflare's platform-authenticated ctx.access context, matching application audience and an explicitly allowlisted email returned by getIdentity(). No manual signing-key fetch or trust in client-provided identity headers. Publish requests must be same-origin JSON with a dedicated header. The server only writes to the configured magazineSettings entry, verifies version and refuses to overwrite unpublished drafts. It updates the configuration field then publishes using Contentful's optimistic version header. A failed publication after update requires manual review of the draft in Contentful. Existing copy/export workflow remains available.

## Provision once

1. Create a Cloudflare account (Workers & Pages) and a Zero Trust team; protect the production workers.dev address of margins-magazine-admin with Cloudflare Access. Use a policy allowing only the administrator's email address (one-time PIN or an existing identity provider). Disable unprotected preview URLs. Find the team domain and application AUD in Access settings.
2. Deploy this branch's Worker using Wrangler, from magazine-admin: npx wrangler deploy. The entry module bundles magazine-studio.html. Use the workers.dev URL; no DNS changes or migration of the public website required. Before configuration it fails closed.
3. In Worker Settings > Variables and Secrets, configure ACCESS_AUD, ADMIN_EMAILS (comma-separated exact email addresses), CONTENTFUL_SPACE_ID, CONTENTFUL_ENVIRONMENT (usually master), CONTENTFUL_ENTRY_ID (the actual published Magazine Settings entry ID, not the model ID), CONTENTFUL_LOCALE (the space's default locale, e.g. en-US), CONTENTFUL_MANAGEMENT_TOKEN (secret). Create the management token in Contentful Settings > API keys > Content management tokens using a least-privilege editorial account when possible. Never put tokens in source code, public Studio or chat. Use Cloudflare's secret storage or wrangler secret put.
4. Open the protected Worker address. Sign in. Verify the session identifies the authorized email and the current published configuration. Make a reversible test change, explicitly publish, and verify the live website after the Contentful delivery cache refreshes. Restore the test change if needed. Do not use the public GitHub Pages editor for direct publishing. Its export workflow continues to work.

## Tests

node --test tests/magazine-admin.test.mjs exercises trusted Access context, audience mismatch, unauthorized accounts, CSRF origin validation, payload validation, version conflicts and mocked Contentful update/publish. It does not make real Contentful mutations. Real Access login and a real reversible publish need the owner's Cloudflare/Contentful setup before production acceptance.
Deployment configuration verified.

The direct Worker requires Cloudflare Access on all traffic. ACCESS_TEAM_DOMAIN is no longer used. No static-asset router or service binding is configured; requests without ctx.access are denied.
