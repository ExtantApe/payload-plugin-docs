# Feature source registry contract

`config.custom.docsSources` is an array of feature sources registered by other
Payload plugins. A plugin that provides features appends its source and
preserves existing entries and other `config.custom` fields. The Docs plugin
preserves the registry when it adds `config.custom.docs`, so sources can
register before or after the Docs plugin runs.

## Entry shape

```ts
import type { Payload, PayloadRequest } from 'payload'

export type Req = Partial<PayloadRequest>
export type Stage = 'available' | 'members' | 'in-progress' | 'planned'

export type Feature = {
  id: string
  section: { key: string; title: string }
  title: string
  summary?: string
  details?: string
  stage: Stage
  audience?: string
  /** Site paths the feature's pages live at, for the generator's UI text and for link checks. */
  links?: string[]
  notesForDocs?: string
  /** Changes whenever the feature's words change: a hash or an updatedAt. */
  version: string
}

export type FeatureSource = { name: string; list: (args: { payload: Payload; req?: Req }) => Promise<Feature[]> }
```

- `name` identifies the source on its pages. Use the same name as `source`
  when calling `onFeatureChange`.
- `list` receives the Payload instance and an optional partial request. It
  returns the source's current features.
- `id` identifies a feature within its source. Docs compares IDs as strings.
- `section.key` is the section's path segment. `section.title` is its label.
- `title` supplies the page title and the basis for a new page's slug.
- `summary` supplies the fallback page summary.
- `details` can extend the body for features outside the planned stage when
  no generator is configured.
- `stage` is stored on the page. Planned features use a preset body with
  the feature summary and bypass the generator.
- `audience` and `notesForDocs` are passed to the configured generation hooks.
- `links` supplies site paths to the generation hooks. The link check reads
  links from published page bodies.
- `version` is compared with the page's generation marker. Change it when
  the feature's words change.

## Runtime rules

Docs reads the configured `sources` option first, then the registry entries.
A missing registry or a registry value that is not an array is silently
treated as empty. Names must be unique across both lists. The comparison is
case-sensitive and uses names as supplied.

Docs does not validate field types or require a nonempty name. It does not
validate the feature list returned by `list`. A duplicate name makes
`sourcesOf` throw and stops `syncDocs` before any source is called.
`checkDocs` returns `ok: false` with only a `duplicate` problem whose `ref`
is `sources`. A null or undefined entry also throws when Docs reads its
name. `checkDocs` reports that failure as a duplicate too.

If `list` is missing or throws, sync logs the failure and records the name in
`failedSources`. The source's pages are left alone. The check reports
`sourceFailed` and continues. A malformed return value can fail outside
that error handler. An empty array makes sync log a warning and leave the
pages alone. The check reports `emptySource` only if the source has an
unarchived page. For a nonempty list, sync archives pages for feature IDs
that are absent from the list.

## When Docs reads the registry

Docs does not read the registry during plugin setup. `sourcesOf(payload)`
reads it from the current `payload.config` on each call. Both `syncDocs`
and `checkDocs` call `sourcesOf`. The direct `onFeatureChange` hook uses
the supplied source name without reading the registry.

## Example

```ts
import type { Plugin } from 'payload'

const catalogPlugin: Plugin = (config) => ({
  ...config,
  custom: {
    ...config.custom,
    docsSources: [
      ...(config.custom?.docsSources ?? []),
      {
        name: 'catalog',
        list: async () => [
          {
            id: 'saved-searches',
            section: { key: 'search', title: 'Search' },
            title: 'Saved searches',
            stage: 'available',
            version: '1',
          },
        ],
      },
    ],
  },
})
```
