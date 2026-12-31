import { describe, expect, it } from 'vitest'

import { lint } from '../src/index.js'

// Everything here is made up.
const o = (slugs: string[]) => ({ allow: [], privateTerms: [], slugs }) as never

describe('lint: slugs are matched as plain text', () => {
  it('does not throw on a slug with regular-expression characters', () => {
    expect(() => lint(o(['a(b', 'x[y', 'p+']), 'Nothing here.')).not.toThrow()
  })
  it('finds a slug written as code, however it is spelled', () => {
    expect(lint(o(['a(b']), 'Set `a(b` first.').map((h) => h.text)).toEqual(['a(b'])
  })
  it('does not treat a dot or plus as a wildcard', () => {
    expect(lint(o(['x.y', 'a+']), 'See `xzy` and `aaa`.')).toEqual([])
  })
})
