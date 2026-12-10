import { ReactNode } from 'react'
import { CaseStudy } from '../../../types/case'
import MetricTicker, { MetricReading } from './metric-ticker'
import { SCENE_WIDTH } from './primitives'
import { ScenePlayback } from './use-scene-playback'
import { Timeline } from './timeline'

interface SceneFrameProps<Id extends string> {
  study: CaseStudy
  timeline: Timeline<Id>
  playback: ScenePlayback<Id>
  /** Height of the scene's viewBox. The width is shared by every scene. */
  height: number
  reading: MetricReading
  children: ReactNode
}

/** Caption above, SVG in the middle, metric and replay below. Every scene renders inside one. */
export default function SceneFrame<Id extends string>({
  study,
  timeline,
  playback,
  height,
  reading,
  children,
}: SceneFrameProps<Id>) {
  const { frame, replay, reducedMotion, ref } = playback
  return (
    <div ref={ref} className="rounded-lg border border-alt-border bg-alt-darker p-2 sm:p-5">
      <div className="flex gap-1" aria-hidden="true">
        {timeline.steps.map((step, i) => (
          <span
            key={step.id}
            className={`h-1 flex-1 rounded transition-colors duration-300 ${
              i <= frame.index ? 'bg-alt-accent' : 'bg-alt-border'
            }`}
          />
        ))}
      </div>
      <p className="mt-3 min-h-[2.5rem] font-mono text-[13px] leading-5 text-alt-light">
        <span className="text-alt-accent">
          {frame.index + 1}/{timeline.steps.length}
        </span>{' '}
        {frame.step.caption}
      </p>

      <svg
        role="img"
        aria-label={study.diagramLabel}
        viewBox={`0 0 ${SCENE_WIDTH} ${height}`}
        className="mx-auto mt-2 block h-auto w-full max-w-[640px] max-h-[56vh] font-mono"
        focusable="false"
      >
        {children}
      </svg>

      <div className="mt-4 flex items-end justify-between gap-4">
        <MetricTicker metric={study.metric} reading={reading} settled={frame.done} />
        {!reducedMotion && (
          <button
            type="button"
            onClick={replay}
            aria-label={`Replay the ${study.company} animation`}
            className="shrink-0 rounded border border-alt-accent px-3 py-1.5 font-mono text-xs text-alt-accent transition-colors duration-200 hover:bg-alt-accent/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-alt-accent"
          >
            ↻ Replay
          </button>
        )}
      </div>
    </div>
  )
}
