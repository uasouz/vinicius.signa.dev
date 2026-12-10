/**
 * A scene is a timeline of named steps. Everything on screen (caption, metric,
 * SVG state) is a pure function of one number, the elapsed time. Scenes read
 * `frame.at('step-id')`, which is 0 before the step, 1 after it and the
 * progress in between, so no scene keeps booleans or timers of its own.
 */

export interface StepDef<Id extends string> {
  id: Id
  caption: string
  ms: number
}

export interface TimedStep<Id extends string> extends StepDef<Id> {
  start: number
  end: number
}

export interface Timeline<Id extends string> {
  steps: readonly TimedStep<Id>[]
  total: number
}

export interface Frame<Id extends string> {
  elapsed: number
  total: number
  index: number
  /** Number of steps in the timeline. */
  stepCount: number
  step: TimedStep<Id>
  done: boolean
  /** Progress of a step in 0..1: 0 before it starts, 1 once it has ended. */
  at: (id: Id) => number
}

export function defineTimeline<Id extends string>(defs: readonly StepDef<Id>[]): Timeline<Id> {
  let cursor = 0
  const steps = defs.map((def) => {
    const step = { ...def, start: cursor, end: cursor + def.ms }
    cursor = step.end
    return step
  })
  return { steps, total: cursor }
}

export function frameAt<Id extends string>(timeline: Timeline<Id>, elapsed: number): Frame<Id> {
  const { steps, total } = timeline
  const clamped = Math.min(Math.max(elapsed, 0), total)
  let index = steps.findIndex((step) => clamped < step.end)
  if (index === -1) index = steps.length - 1
  const progress = new Map(
    steps.map((step) => [step.id, Math.min(Math.max((clamped - step.start) / step.ms, 0), 1)] as const),
  )
  return {
    elapsed: clamped,
    total,
    index,
    stepCount: steps.length,
    step: steps[index],
    done: clamped >= total,
    at: (id) => progress.get(id) ?? 0,
  }
}
