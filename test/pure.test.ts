import type { Config } from 'payload'
import { describe, expect, it } from 'vitest'

import { docsPlugin, DocsError, lint, textOf } from '../src/index.js'
import { docsCollection, pageText } from '../src/collection.js'
import { asRead } from '../src/lint.js'
import { bodyHash, configOf, slugOf } from '../src/util.js'

// Pieces that need no database: the lint, the text helpers, and the shape of what the plugin adds.
// Everything here is made up.

const resolved = (extra: Record<string, unknown> = {}) => ({ allow: ['YouTube', 'STRIPE_API'], privateTerms: ['Secret Name'], slugs: ['animal-records', 'users', 'extraField', 'a_b'], ...extra }) as never
const hits = (t: string, o = resolved()) => lint(o, t).map((h) => `${h.kind}: ${h.text}`)

describe('lint: each kind of internal (test audit 2026-12-20)', () => {
  it('environment variables are capitals with an underscore and at least two more characters', () => {
    expect(hits('Set DATABASE_URL and HTTP_OK')).toEqual(['environment variable: DATABASE_URL', 'environment variable: HTTP_OK'])
    expect(hits('A_BC')).toEqual(['environment variable: A_BC'])
    for (const fine of ['a_b_c', 'lowercase_name', 'A_B', 'USER', 'Hello World']) expect(hits(fine, resolved({ slugs: [] }))).toEqual([])
  })

  it('file paths: a source folder path, or a file ending in a code or config extension', () => {
    expect(hits('Open src/app/page.tsx')).toEqual(['file path: src/app/page.tsx'])
    expect(hits('Edit config.json')).toEqual(['file path: config.json'])
    expect(hits('lib/util.ts and scripts/run.sh').map((h) => h.split(': ')[0])).toEqual(['file path', 'file path'])
    for (const fine of ['notes.txt', 'page.TS', 'See the docs folder']) expect(hits(fine, resolved({ slugs: [] }))).toEqual([])
  })

  it('IP addresses: four dotted numbers, even out of range, and not a version or a shorter run', () => {
    expect(hits('Server 192.168.0.1:3000')).toEqual(['IP address: 192.168.0.1'])
    expect(hits('999.999.999.999')).toEqual(['IP address: 999.999.999.999'])
    for (const fine of ['1.2.3', 'v1.2.3.4', 'Version 2.0']) expect(hits(fine, resolved({ slugs: [] }))).toEqual([])
  })

  it('internal hosts: localhost and the usual private or hosting suffixes, in any case', () => {
    for (const t of ['localhost', 'LocalHost:3000', 'my.local', 'a.internal', 'office.lan', 'x.vercel.app', 'cluster0.mongodb.net']) expect(hits(t).map((h) => h.split(':')[0]), t).toEqual(['internal host'])
    expect(hits('Visit example.org')).toEqual([])
  })

  it('key-like strings: a known prefix with a long tail, or a long run of letters and digits', () => {
    expect(hits('whsec_abcdefghijklmnop')).toEqual(['key-like string: whsec_abcdefghijklmnop'])
    expect(hits('abcdefghijklmnopqrstuvwxyz012345')).toEqual(['key-like string: abcdefghijklmnopqrstuvwxyz012345'])
    for (const fine of ['abcdefghijklmnopqrstuvwxyz01234', 'sk-short', 'a perfectly ordinary sentence']) expect(hits(fine, resolved({ slugs: [] }))).toEqual([])
  })

  it('allowed names pass in any case, but only the name itself', () => {
    expect(hits('Use STRIPE_API and stripe_api')).toEqual([])
    expect(hits('Watch on youtube or YOUTUBE')).toEqual([])
    expect(hits('Use DATABASE_URL and STRIPE_API')).toEqual(['environment variable: DATABASE_URL'])
  })

  it('private terms hit in any case, never echo the term, and blank terms in the list do nothing here', () => {
    expect(hits('the secret name leaks')).toEqual(['private term: (a private term)'])
    expect(hits('The SECRET NAME')).toEqual(['private term: (a private term)'])
    expect(hits('Nothing here', resolved({ privateTerms: ['', 'Secret Name'] }))).toEqual([])
  })

  it('collection and field names: whole words written like code, or a single word only inside code marks', () => {
    expect(hits('We keep animal-records safe')).toEqual(['collection or field name: animal-records'])
    expect(hits('extraField is set')).toEqual(['collection or field name: extraField'])
    expect(hits('extrafield is set')).toEqual(['collection or field name: extraField'])
    expect(hits('a_b here')).toEqual(['collection or field name: a_b'])
    expect(hits('Use the `users` collection')).toEqual(['collection or field name: users'])
    // Ordinary words are fine, a longer name that merely contains the slug is fine, and the code-mark check is exact in case.
    expect(hits('Your users are great')).toEqual([])
    expect(hits('pre-animal-records and animal-records-2')).toEqual([])
    expect(hits('the `Users` collection')).toEqual([])
  })

  it('an allowed slug passes, and a clean page has no hits', () => {
    expect(hits('We keep animal-records safe', resolved({ allow: ['Animal-Records'] }))).toEqual([])
    expect(hits('Add an animal, then open its page.')).toEqual([])
    expect(hits('')).toEqual([])
  })

  it('reports each internal each time it appears, with the kind named', () => {
    expect(hits('DATABASE_URL then DATABASE_URL')).toEqual(['environment variable: DATABASE_URL', 'environment variable: DATABASE_URL'])
    expect(hits('DATABASE_URL at 10.0.0.1')).toEqual(['environment variable: DATABASE_URL', 'IP address: 10.0.0.1'])
  })
})

describe('asRead: text as a reader sees it (test audit 2026-12-20)', () => {
  it('decodes numeric and named entities, and leaves a broken one alone', () => {
    expect(asRead('a&#x41;b&#66;c')).toBe('aAbBc')
    expect(asRead('x&lowbar;y&UnderBar;z')).toBe('x_y_z')
    expect(asRead('&hyphen;&dash;&minus;')).toBe('---')
    expect(asRead('a&nbsp;b&ensp;c&emsp;d&thinsp;e')).toBe('a b c d e')
    expect(asRead('&#x;')).toBe('&#x;')
  })

  it('drops tags and comments but keeps the words between them', () => {
    expect(asRead('<b>x</b><!--hidden-->y')).toBe('xy')
    expect(asRead('<a href="u">link</a>')).toBe('link')
    expect(asRead('a < b and c > d')).toBe('a < b and c > d')
    expect(asRead('<!-- one --> and <!-- two -->')).toBe(' and ')
  })

  it('removes Markdown backslashes before punctuation only', () => {
    expect(asRead('a\\*b\\_c\\#d')).toBe('a*b_c#d')
    expect(asRead('a\\qb')).toBe('a\\qb')
  })

  it('removes invisible characters and makes look-alike hyphens and spaces plain', () => {
    expect(asRead('a\u200Bb\u200Cc\u200Dd\u2060e\uFEFFf\u00ADg')).toBe('abcdefg')
    expect(asRead('x\u2010y\u2013z\u2212w\uFF0Dv')).toBe('x-y-z-w-v')
    expect(asRead('a\u00A0b\u2007c\u202Fd')).toBe('a b c d')
    expect(asRead('ｆｕｌｌ')).toBe('full')
  })
})

describe('textOf: the plain text of a page body (test audit 2026-12-20)', () => {
  it('returns a string as it is, and nothing for anything that is not text or a tree', () => {
    expect(textOf('plain')).toBe('plain')
    for (const none of [null, undefined, 5, true, {}, [], { children: 'no' }]) expect(textOf(none)).toBe('')
  })

  it('reads text, link addresses and link fields from a rich-text tree, in order', () => {
    const tree = { root: { children: [{ text: 'a' }, { children: [{ text: 'b', url: 'https://x.example' }], fields: { url: '/inner' } }, { children: [{ text: 'c' }] }] } }
    expect(textOf(tree)).toBe('a\n/inner\nb\nhttps://x.example\nc')
  })

  it('does not follow a non-array children, and skips values that are not objects', () => {
    expect(textOf({ root: { children: [null, 'x', 7, { text: 'ok' }] } })).toBe('ok')
    expect(textOf({ root: { children: { text: 'hidden' } } })).toBe('')
    expect(textOf({ text: 5 })).toBe('')
  })
})

describe('the small helpers (test audit 2026-12-20)', () => {
  it('slugOf makes a short, plain, dashed slug and never an empty one', () => {
    expect(slugOf('Hello, World!')).toBe('hello-world')
    expect(slugOf('  A  b__c--d ')).toBe('a-b-c-d')
    expect(slugOf('Ünïcode Tëst')).toBe('unicode-test')
    expect(slugOf('Café au lait')).toBe('cafe-au-lait')
    expect(slugOf('!!!')).toBe('page')
    expect(slugOf('')).toBe('page')
    expect(slugOf('x'.repeat(200))).toHaveLength(80)
  })

  it('bodyHash is 32 hex characters, stable, and changes with any character', () => {
    expect(bodyHash('a')).toBe('ca978112ca1bbdcafac231b39a23dc4d')
    expect(bodyHash('a')).toMatch(/^[0-9a-f]{32}$/)
    expect(bodyHash('a')).toBe(bodyHash('a'))
    expect(bodyHash('a')).not.toBe(bodyHash('a '))
    expect(bodyHash('')).toMatch(/^[0-9a-f]{32}$/)
  })

  it('DocsError carries a code and a public message, 400 unless told otherwise', () => {
    const e = new DocsError('lint', 'Rewrite it.')
    expect(e).toBeInstanceOf(Error)
    expect(e.code).toBe('lint')
    expect(e.status).toBe(400)
    expect(e.isPublic).toBe(true)
    expect(e.data).toEqual({ code: 'lint' })
    expect(new DocsError('notReviewer', 'No.', 403).status).toBe(403)
  })

  it('configOf reads the plugin’s settings from the config, or says it is not set up', () => {
    const payload = (docs?: unknown) => ({ config: { custom: docs ? { docs } : undefined } }) as never
    expect(configOf(payload({ slug: 'x' }))).toEqual({ slug: 'x' })
    expect(() => configOf(payload())).toThrow(/not configured/)
    expect(() => configOf({ config: {} } as never)).toThrow(/not configured/)
  })

  it('pageText joins what a reader sees: section, path, title, summary and body, with missing parts blank', () => {
    expect(pageText({ section: 'S', sectionKey: 'k', slug: 'p', title: 'T', summary: 'Sum', body: 'B' })).toBe('S\nk\np\nT\nSum\nB')
    expect(pageText({})).toBe('\n\n\n\n\n')
    expect(pageText({ title: 'T', body: { root: { children: [{ text: 'rich' }] } } })).toBe('\n\n\nT\n\nrich')
  })
})

describe('docsPlugin: what it adds and how it resolves its options (test audit 2026-12-20)', () => {
  const access = { edit: () => true, review: () => true }
  const base = () => ({ collections: [{ slug: 'users', fields: [] }, { slug: 'animal-records', fields: [] }], custom: { keep: 1 } }) as unknown as Config
  const run = (options: Record<string, unknown> = {}, config: Config = base()) => docsPlugin({ access, ...options } as never)(config) as Config
  const docs = (c: Config) => (c.custom as { docs: Record<string, any> }).docs // eslint-disable-line @typescript-eslint/no-explicit-any

  it('adds the pages collection last, keeps the site’s config, and does not change its input', () => {
    const input = base()
    const out = run({}, input)
    expect(out.collections!.map((c) => c.slug)).toEqual(['users', 'animal-records', 'docs-pages'])
    expect((out.custom as Record<string, unknown>).keep).toBe(1)
    expect(input.collections).toHaveLength(2)
    expect((input.custom as Record<string, unknown>).docs).toBeUndefined()
    expect((docsPlugin({ access } as never)({} as Config) as Config).collections!.map((c) => c.slug)).toEqual(['docs-pages'])
  })

  it('uses its defaults: base path, group, no sources, allow-list and private terms; slugs from the config', () => {
    const d = docs(run())
    expect(d).toMatchObject({ slug: 'docs-pages', basePath: '/docs', adminGroup: 'Docs', sources: [], allow: [], privateTerms: [], slugs: ['users', 'animal-records'] })
    expect(typeof d.onFeatureChange).toBe('function')
    expect(d.generate).toBeUndefined()
  })

  it('takes the site’s own slug, base path (trailing slash dropped), group, slugs and allow-list', () => {
    const d = docs(run({ collectionSlug: 'help', basePath: '/help/', adminGroup: 'Support', slugs: ['only-this'], allow: ['Stripe'] }))
    expect(d).toMatchObject({ slug: 'help', basePath: '/help', adminGroup: 'Support', slugs: ['only-this'], allow: ['Stripe'] })
    expect(run({ collectionSlug: 'help' }).collections!.map((c) => c.slug)).toContain('help')
    expect(docs(run({ basePath: '/' })).basePath).toBe('')
  })

  it('keeps only real private terms: strings with something in them', () => {
    expect(docs(run({ privateTerms: ['a', '', '   ', 'b c', 5, null, undefined] })).privateTerms).toEqual(['a', 'b c'])
  })

  it('refuses to start when an access answer is missing or not a function', () => {
    for (const bad of [{ edit: undefined }, { review: undefined }, { edit: 'yes' }, { review: true }]) expect(() => run({ access: { ...access, ...bad } })).toThrow(/access\.edit/)
    expect(() => docsPlugin({} as never)({} as Config)).toThrow()
  })

  it('builds the pages collection with drafts, versions kept to 20, no delete for anyone, and an index on source and feature', async () => {
    const o = docs(run())
    const c = docsCollection(o as never)
    expect(c.versions).toEqual({ drafts: true, maxPerDoc: 20 })
    expect(c.indexes).toEqual([{ fields: ['source', 'featureId'] }])
    expect(await (c.access!.delete as () => unknown)()).toBe(false)
    expect(c.admin?.group).toBe('Docs')
    const names = c.fields.map((f) => ('name' in f ? f.name : null))
    for (const n of ['kind', 'source', 'featureId', 'sectionKey', 'section', 'slug', 'title', 'summary', 'body', 'stage', 'order', 'generatedFrom', 'outOfDate', 'archived', 'review']) expect(names).toContain(n)
  })

  it('shows the public only published, unarchived pages; editors see everything; a sloppy "truthy" answer counts as no', async () => {
    const read = docsCollection({ ...docs(run()), edit: ({ req }: { req: { user?: { role?: string } } }) => (req.user?.role === 'editor' ? true : req.user?.role === 'sloppy' ? 'yes' : false) } as never).access!.read as (a: unknown) => Promise<unknown>
    expect(await read({ req: { user: { role: 'editor' } } })).toBe(true)
    const publicOnly = { and: [{ _status: { equals: 'published' } }, { archived: { not_equals: true } }] }
    expect(await read({ req: { user: null } })).toEqual(publicOnly)
    expect(await read({ req: { user: { role: 'sloppy' } } })).toEqual(publicOnly)
  })

  it('lets only editors read a page’s sync and review fields', async () => {
    const o = { ...docs(run()), edit: ({ req }: { req: { user?: { role?: string } } }) => req.user?.role === 'editor' } as never
    const fields = docsCollection(o).fields as { name?: string; access?: { read?: (a: unknown) => Promise<boolean> } }[]
    for (const n of ['source', 'featureId', 'generatedFrom', 'outOfDate', 'review']) {
      const read = fields.find((f) => f.name === n)!.access!.read!
      expect(await read({ req: { user: { role: 'editor' } } }), n).toBe(true)
      expect(await read({ req: { user: null } }), n).toBe(false)
    }
  })
})
