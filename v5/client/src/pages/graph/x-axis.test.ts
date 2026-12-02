import { describe, expect, it } from 'vitest'
import type { Scaffold } from '../../api/scaffold'
import type { Commit } from '../../schema'
import { joinScaffolds } from './x-axis'

const commit = (value: string) => ({ value }) as Commit

const scaffold = (branch: string | null, values: string[]): Scaffold => ({
  branch,
  commits: values.map(commit),
  listed: new Set(),
  pending: false,
  failures: [],
})

describe('joinScaffolds (GR17)', () => {
  it('gives each branch a stretch as wide as the widest, with a blank between them', () => {
    const axis = joinScaffolds([
      scaffold('a', ['a1', 'a2', 'a3', 'a4']),
      scaffold(null, ['n1']),
      scaffold('c', ['c1', 'c2']),
    ])
    const filler = (n: number) => `\0${n}`
    expect(axis.values).toEqual([
      ...['a1', 'a2', 'a3', 'a4'],
      ' ',
      ...['n1', filler(0), filler(1), filler(2)],
      '  ',
      ...['c1', filler(3), 'c2', filler(4)],
    ])
    expect(axis.gaps).toEqual([
      { position: 4, value: ' ' },
      { position: 9, value: '  ' },
    ])
    expect(axis.stretches).toEqual([
      { label: 'a', first: 0, last: 3, gapAfter: ' ' },
      { label: 'No branch', first: 5, last: 8, gapAfter: '  ' },
      { label: 'c', first: 10, last: 13 },
    ])
    expect(axis.stretchAt).toEqual([0, 0, 0, 0, -1, 1, 1, 1, 1, -1, 2, 2, 2, 2])
  })

  it('has no gap or filler for a single branch, nor for one without commits', () => {
    const axis = joinScaffolds([scaffold('a', []), scaffold('b', ['b1', 'b2'])])
    expect(axis.values).toEqual(['b1', 'b2'])
    expect(axis.gaps).toEqual([])
    expect(axis.stretches).toEqual([{ label: 'b', first: 0, last: 1 }])
  })
})
