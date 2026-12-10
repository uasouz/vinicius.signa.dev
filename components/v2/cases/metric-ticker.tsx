import { CaseMetric } from '../../../types/case'
import { TONE_CLASS, Tone } from './primitives'

export interface MetricReading {
  /** The value shown right now, already formatted. */
  value: string
  /** 0..1 fill for the bar under the value. Leave out for a metric that is not a quantity. */
  fill?: number
  tone: Tone
}

const BAR_CLASS: Record<Tone, string> = {
  neutral: 'bg-alt-muted',
  bad: 'bg-alt-bad',
  good: 'bg-alt-good',
  accent: 'bg-alt-accent',
}

interface MetricTickerProps {
  metric: CaseMetric
  reading: MetricReading
  settled: boolean
}

/** The number below the diagram. The ticking value is decorative, the static before and after line carries the meaning. */
export default function MetricTicker({ metric, reading, settled }: MetricTickerProps) {
  return (
    <div className="min-w-0 flex-1">
      <p className="font-mono text-xs text-alt-muted">{metric.label}</p>
      <p
        aria-hidden="true"
        className={`font-mono text-2xl sm:text-3xl font-bold tabular-nums leading-tight ${TONE_CLASS[reading.tone]}`}
      >
        {reading.value}
      </p>
      <p className="font-mono text-xs text-alt-muted flex flex-wrap items-center gap-x-2 gap-y-1">
        <span>
          {metric.before && (
            <>
              {metric.before} <span className="text-alt-accent">→</span>{' '}
            </>
          )}
          {metric.after}
        </span>
        {metric.delta && (
          <span
            className={`rounded px-1.5 py-0.5 border border-alt-good/40 text-alt-good transition-opacity duration-300 ${
              settled ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {metric.delta}
          </span>
        )}
      </p>
      {reading.fill !== undefined && (
        <div className="mt-2 h-1.5 rounded bg-alt-border overflow-hidden" aria-hidden="true">
          <div
            className={`h-full rounded ${BAR_CLASS[reading.tone]}`}
            style={{ width: `${Math.max(reading.fill, 0.01) * 100}%` }}
          />
        </div>
      )}
    </div>
  )
}
