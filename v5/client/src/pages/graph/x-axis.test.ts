import { describe, expect, it } from 'vitest'
import type { Scaffold } from '../../api/scaffold'
import type { Commit } from '../../schema'
import type { PlotGeometry } from '../../components/chart'
import { joinScaffolds, thinTicks } from './x-axis'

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
    expect(axis.ticks).toEqual(['a1', 'a2', 'a3', 'a4', 'n1', 'c1', 'c2'])
  })

  it('has no gap or filler for a single branch, nor for one without commits', () => {
    const axis = joinScaffolds([scaffold('a', []), scaffold('b', ['b1', 'b2'])])
    expect(axis.values).toEqual(['b1', 'b2'])
    expect(axis.gaps).toEqual([])
    expect(axis.ticks).toBeUndefined()
    expect(axis.stretches).toEqual([{ label: 'b', first: 0, last: 1 }])
  })
})

describe('thinTicks (GR17)', () => {
  const many = Array.from({ length: 100 }, (_, i) => `d${i}`)
  const axis = joinScaffolds([scaffold('dense', many), scaffold('sparse', ['s1', 's2'])])
  /** A plot `width` pixels wide whose first position is at its left edge, `step` pixels apart. */
  const drawn = (step: number, width: number, left = 0): PlotGeometry =>
    ({
      area: { left: 0, top: 0, width, height: 100 },
      x: (position: number) => left + position * step,
      y: (value: number) => value,
      yAxes: new Map(),
    }) satisfies PlotGeometry

  it('labels every commit while they are far enough apart, and every few once they are not', () => {
    // 100 pixels apart: all of them.
    expect(thinTicks(axis, drawn(100, 100000))).toHaveLength(102)
    // 6 pixels apart: one in 4 of the dense stretch's, the sparse one's, as far apart, in full.
    const thinned = thinTicks(axis, drawn(6, 10000))
    expect(thinned.filter((tick) => tick.startsWith('d'))).toHaveLength(25)
    expect(thinned.filter((tick) => tick.startsWith('s'))).toEqual(['s1', 's2'])
  })

  it('labels only the commits in view', () => {
    // The first 10 positions, in a plot 60 pixels wide that starts 6 pixels apart.
    expect(thinTicks(axis, drawn(6, 60))).toEqual(['d0', 'd4', 'd8'])
  })
})
