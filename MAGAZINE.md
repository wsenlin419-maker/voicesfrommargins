# Magazine editorial settings

The living magazine reads the site's existing published article and voiceEntry records. It does not write to Contentful or delete existing data. The old Data & Insights view remains accessible in code, but its public menu and footer entries are replaced by Magazine.

## Edit without duplicating articles

Edit `assets/magazine.json` on GitHub (or in a local checkout) and publish the change normally. Set title, issue, subtitle (English), coverImage (public HTTPS URL), accent (six-digit hex), editorial (English), autoSync, includeVoices, order and exclude (article slugs; use voice:SLUG for voice entries). With autoSync false, only IDs in order are included. With autoSync true, remaining eligible content follows in publication-date order. Overrides are keyed by slug: e.g. {"my-article":{"title":{"en":"Short title"},"excerpt":{"en":"Short deck"},"coverImage":"https://...","layout":"text"}}. Layout values: text, photo (default varies by category). Body text remains synced to the original. No private keys are needed.

## Visual draft studio

Open `magazine-studio.html` on the same local development server as `index.html`. It loads the actual reader in a same-origin preview iframe and reads public contributions. Use the form to change settings, select and reorder content, edit magazine-only titles or excerpts, and apply the draft. Save and restore a draft in the current browser, or import/export JSON. Copy CMS JSON to paste into the Contentful Object field. No changes are published from the studio itself, and it is not a private/authenticated CMS. The local configuration and published CMS entry remain the publication sources. A published CMS entry takes precedence over the GitHub JSON fallback.

## Optional Contentful editing (not provisioned)

Create a content type ID `magazineSettings` with a JSON Object field ID `configuration` (not localized), and publish one entry. Paste the same JSON schema as assets/magazine.json. The newest published entry is read through the existing read-only delivery API and overrides the local fallback. A missing model or failed request is harmless. Do not put a management or preview token in the site.

## Scope and limits

The reader paginates paragraphs using measured text boundaries while preserving inline formatting, with desktop spreads and mobile single pages. Very large indivisible blocks (tables, images, lists) can scroll within the paper page; the original article is always available. Navigation includes a hinged-leaf transition and mobile swipes, not a complete physical 3D flip simulation. Print / Save PDF uses the browser's continuous reading layout, not an immutable fixed-layout reproduction. Voice archive entries include public metadata and notes, with links to their full entries. Content refresh follows the website's existing CMS requests, so the edition updates on loading/reloading, not via a realtime push subscription. The live edition is not an immutable issue archive. Archived issue snapshots and full browser validation are follow-up work. Test before merging.

## Reader navigation

The magazine also provides page thumbnail previews (compact HTML miniatures, not screenshot reproductions), page text search, page-number jumping, 100–200% zoom, and fullscreen where supported (an expanded reader fallback otherwise). These controls are scoped to the magazine. The design references general digital flipbook interaction patterns; no third-party template or template artwork is embedded.

## Reference visual system

The magazine's reference is the supplied three-page editorial template, not the site's former blue-cover mockup. The layout uses a full-bleed image cover with white uppercase masthead and optional volume/number/date, white contents page with a banner image and numbered category rows, and white three-column features with olive uppercase prefix and large charcoal serif display title. The photo-led opener places its image in the upper-right two columns; the first text column runs alongside it. The editor specified Gupter Bold (700) for display titles, Inter Bold (700) for secondary headings and categories, and Gupter Regular (400) for body and editorial text. These faces are loaded from Google Fonts; the magazine uses English content only, independently of the site language. Font loading triggers a fresh measured pagination pass. Existing published images are used with a muted grade, not the template artwork. Set coverImage and contentsImage independently; set volume, number, date, and English headlinePrefix/headlineDisplay in Studio. No fabricated issue date or price. All other website styles remain unchanged.

The magazine, its home-page entry and Studio are English-only. Localized source records use their English values, and records lacking an English title are omitted rather than automatically translated. Existing bilingual website articles are not changed. Older settings with English localization objects remain readable.

## Live validation

The branch-only workflow also runs a read-only browser check against published Contentful data and actual loaded Gupter/Inter font faces. It reports only aggregate counts and status codes (no article contents or credentials). External network failures are identified separately from functional test failures. Documentation-only changes do not trigger CI. Related edits should be committed together.

## Editor workspace and publishing

Studio now has a reader-only iframe, automatic draft previews (debounced, optional), page cards and page jump/zoom controls. Select existing published artwork for cover or contents, or enter a public HTTPS image URL. The source status distinguishes GitHub fallback from the published Contentful configuration. The Open Contentful link opens the dashboard; it does not authenticate or publish on the editor's behalf. No management access token is stored. To enable CMS publishing, create the magazineSettings model and its non-localized Object field configuration, then create and publish an entry containing exported JSON. Changes are read on reload. The studio is a local draft workspace, not an authenticated content editor.

## Final edition audit

The live check verifies whether published magazineSettings is adopted, then visits every generated page at desktop and mobile sizes and reports clipping, explicitly scrollable content, title-width problems and aggregate image availability. Geometry checks do not substitute for human editorial review; large tables and other indivisible blocks may scroll. No article text or credentials are logged.

Pagination splits long lists, nested containers, code and table rows into subsequent columns/pages; table headers repeat. If a block cannot fit a standard column, a full-width continuation is tried before the explicit scroll fallback. The paper gutter no longer changes measured width. Existing content is retained.
