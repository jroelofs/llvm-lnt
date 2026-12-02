import type { Scaffold } from '../../api/scaffold'
import { branchOptionLabel } from '../../branches'
import type { Commit } from '../../schema'
import type { Gap, Stretch } from './chart'

/** The x-axis of the chart (GR3, GR17): the commits of each branch, one stretch after another. */
export interface XAxis {
  /**
   * What each place of the axis is: a commit, or null for a gap between two branches' stretches,
   * which a branch's ordinals, unrelated to another's (see D1), cannot be put in order with.
   */
  places: (Commit | null)[]
  /** The category of each place: a commit's value, or a blank for a gap or a filler. */
  values: string[]
  gaps: Gap[]
  /** The branches' stretches, which are named on the chart when there are several. */
  stretches: Stretch[]
  /** The stretch each place is in, as an index in `stretches`; -1 for a gap. */
  stretchAt: number[]
}

/**
 * The x-axis of `scaffolds`, one per branch, in order: a stretch each, with a blank category
 * between them. A branch whose scaffold lists no commit has none.
 *
 * The stretches are as wide as one another, whatever their commits: a branch with few of them
 * would be too narrow to see beside one with many. A category is as wide as any other, so a
 * stretch with fewer commits than the widest has blank categories between them (fillers), which
 * spread them evenly over the width. A single branch has none.
 */
export function joinScaffolds(scaffolds: readonly Scaffold[]): XAxis {
  const axis: XAxis = {
    places: [],
    values: [],
    gaps: [],
    stretches: [],
    stretchAt: [],
  }
  const listed = scaffolds.filter(({ commits }) => commits.length > 0)
  const width = Math.max(0, ...listed.map(({ commits }) => commits.length))
  let fillers = 0
  for (const { branch, commits } of listed) {
    const previous = axis.stretches.at(-1)
    if (previous !== undefined) {
      // A blank, a different one for each gap, since a category is only once on the axis.
      const value = ' '.repeat(axis.stretches.length)
      previous.gapAfter = value
      axis.gaps.push({ position: axis.places.length, value })
      axis.places.push(null)
      axis.values.push(value)
      axis.stretchAt.push(-1)
    }
    const first = axis.places.length
    const stretch = axis.stretches.length
    const place = (commit: Commit | null, value: string) => {
      axis.places.push(commit)
      axis.values.push(value)
      axis.stretchAt.push(stretch)
    }
    // Where each commit goes among the `width` categories, one at most to each (the width is at
    // least the number of commits), the first at the start.
    const at = new Set(commits.map((_, j) => Math.floor((j * width) / commits.length)))
    let next = 0
    for (let i = 0; i < width; i++) {
      if (at.has(i)) {
        place(commits[next], commits[next].value)
        next++
      } else {
        // A blank, which no other is the same as, since a category is only once on the axis.
        place(null, `\0${fillers++}`)
      }
    }
    axis.stretches.push({ label: branchOptionLabel(branch), first, last: axis.places.length - 1 })
  }
  return axis
}
