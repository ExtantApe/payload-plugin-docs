# Changelog

## 0.1.2 (2026-12-31)

**This is not a security release. Hosts don't need to change anything.**

- The publish-time lint no longer crashes on a page slug that contains regular expression characters.

## 0.1.1 (2026-11-29)

**This is not a security release. Hosts don't need to change anything.**

- `checkDocs` now answers `ok: false` with a `duplicate` problem when two feature sources have the same name. Before, it threw. `syncDocs` still refuses and changes nothing while they clash. The report shows only that problem until the clash is fixed.
- Releases now publish straight to npm from the release workflow.

After the 14-day test audit of 2026-11-26: four tests for refusals that had none. The plugin won't start without `access.edit` and `access.review`; only editors make or change pages and nobody deletes one; an access answer that isn't exactly `true` counts as a no; and the duplicate source names above.

Tested: 25 integration tests with a fake generator, and the typecheck. Each audit test fails under a one-line change to the guard it covers (7 changes). Not tested: a real site, a real model call.

## 0.1.0 (2026-11-13)

First version, from the owner's 2026-11-09 decisions (the site's feature docs proposal), with features read through source adapters, so it depends on no other plugin: pages kept in step with features, archived not deleted, drafts from the site's generator, the publish-time lint, reviews that hold only for the words reviewed, `checkDocs`, `docsTree` and `docsPage`.

After the security read of 8250b10: drafts for editors only, explicit approval, every feature's page published, many extra pages, an out-of-date flag that clears, archived pages hidden from draft reads, the section and path reviewed and linted, sources that fail or come back empty reported, failed drafts retried, the generator given only feature fields, and a lint that reads through escaping.
