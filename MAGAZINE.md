# Magazine editorial settings

The living magazine reads the site's existing published article and voiceEntry records. It does not write to Contentful or delete existing data. The old Data & Insights view remains accessible in code, but its public menu and footer entries are replaced by Magazine.

## Edit without duplicating articles

Edit `assets/magazine.json` on GitHub (or in a local checkout) and publish the change normally. Set title, issue, subtitle (en/zh), coverImage (public HTTPS URL), accent (six-digit hex), editorial (en/zh), autoSync, includeVoices, order and exclude (article slugs; use voice:SLUG for voice entries). With autoSync false, only IDs in order are included. With autoSync true, remaining eligible content follows in publication-date order. Overrides are keyed by slug: e.g. {"my-article":{"title":{"en":"Short title"},"excerpt":{"en":"Short deck"},"coverImage":"https://...","layout":"text"}}. Layout values: text, photo (default varies by category). Body text remains synced to the original. No private keys are needed.

## Optional Contentful editing (not provisioned)

Create a content type ID `magazineSettings` with a JSON Object field ID `configuration` (not localized), and publish one entry. Paste the same JSON schema as assets/magazine.json. The newest published entry is read through the existing read-only delivery API and overrides the local fallback. A missing model or failed request is harmless. Do not put a management or preview token in the site.

## Scope and limits

The reader paginates text blocks using measured fixed pages, with desktop spread and mobile single-page view. Very large indivisible blocks can scroll within the paper page; the original article is always available. Navigation is a lightweight page-turn transition, not a physical 3D flip. Voice archive entries include public metadata and notes, with links to their full entries. The live edition is not an immutable issue archive. Archived issue snapshots, PDF export, WYSIWYG editor and full browser validation are follow-up work. Test before merging.
