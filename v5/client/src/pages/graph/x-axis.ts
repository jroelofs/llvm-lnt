import type { Scaffold } from '../../api/scaffold'
import { branchOptionLabel } from '../../branches'
import type { Commit } from '../../schema'
import type { PlotGeometry } from '../../components/chart'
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
  /**
   * The commits' categories, when the axis has several stretches, to pick the ones to label from
   * (see `thinTicks`): the blanks between them leave the axis too few of its own to pick from.
   */
  ticks: string[] | undefined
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
    ticks: undefined,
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
  if (axis.stretches.length > 1) {
    axis.ticks = axis.places.flatMap((commit) => (commit ? [commit.value] : []))
  }
  return axis
}

/** How many pixels a label of the x-axis takes along it: its text, at an angle, is that tall. */
const LABEL_PIXELS = 24

/** How wide the plot is taken to be before it has been drawn. */
const ASSUMED_WIDTH = 800

/**
 * The commits of `axis` to label (GR17), as many as legibly fit in the part of the plot in view,
 * `geometry`, which is all of it, and `ASSUMED_WIDTH` wide, until the plot has been drawn: those in
 * view, from the first, each at least as many positions after the one labelled before as takes
 * `LABEL_PIXELS`. A stretch with few commits is labelled in full, and one with many every few, more
 * as the view is zoomed in, as wide a gap between labels on one as on the other.
 */
export function thinTicks(axis: XAxis, geometry: PlotGeometry | null): string[] {
  const count = axis.values.length
  let first = 0
  let last = count - 1
  let step = ASSUMED_WIDTH / Math.max(count, 1)
  if (geometry !== null && count > 1) {
    const { area, x } = geometry
    step = (x(count - 1) - x(0)) / (count - 1)
    first = Math.max(0, Math.ceil((area.left - x(0)) / step))
    last = Math.min(count - 1, Math.floor((area.left + area.width - x(0)) / step))
  }
  const apart = Math.max(1, Math.ceil(LABEL_PIXELS / step))
  const ticks: string[] = []
  let labelled = -Infinity
  for (let i = first; i <= last; i++) {
    const commit = axis.places[i]
    if (commit && i - labelled >= apart) {
      ticks.push(commit.value)
      labelled = i
    }
  }
  return ticks
}
