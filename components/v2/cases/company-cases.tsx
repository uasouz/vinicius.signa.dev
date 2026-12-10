import { useState } from 'react'
import { casesFor } from '../../../constants/cases'
import { CaseStudy } from '../../../types/case'
import { CompanyId } from '../../../types/me'
import { SCENES } from './registry'

const BEAT_LABELS = [
  ['problem', 'Problem'],
  ['approach', 'Approach'],
  ['result', 'Result'],
] as const

/** The cases for one company: a pill switcher, the selected diorama, and its story. Renders nothing when there are none. */
export default function CompanyCases({ company, className = '' }: { company: CompanyId; className?: string }) {
  const cases = casesFor(company)
  const [selectedId, setSelectedId] = useState(cases[0]?.id)
  const study = cases.find((item) => item.id === selectedId) ?? cases[0]
  if (!study) return null
  const Scene = SCENES[study.scene]

  return (
    <div className={className}>
      <h4 className="mb-3 font-mono text-sm text-alt-accent">Cases</h4>
      <div role="group" aria-label="Cases" className="flex flex-wrap gap-2">
        {cases.map((item) => {
          const selected = item.id === study.id
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={selected}
              onClick={() => setSelectedId(item.id)}
              className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-left text-xs transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-alt-accent ${
                selected
                  ? 'border-alt-accent bg-alt-accent/10 text-alt-accent'
                  : 'border-alt-border text-alt-muted hover:border-alt-accent/50 hover:text-alt-light'
              }`}
            >
              <StatusDot status={item.status} />
              <span>{item.title}</span>
            </button>
          )
        })}
      </div>

      <div className="mt-4">
        <Scene key={study.id} study={study} />
      </div>

      <CaseStory study={study} />
    </div>
  )
}

function StatusDot({ status }: { status: CaseStudy['status'] }) {
  return (
    <>
      <span
        aria-hidden="true"
        className={`h-2 w-2 flex-shrink-0 rounded-full ${status === 'written' ? 'bg-alt-accent' : 'border border-alt-muted'}`}
      />
      <span className="sr-only">{status === 'written' ? 'Written:' : 'Coming soon:'}</span>
    </>
  )
}

function CaseStory({ study }: { study: CaseStudy }) {
  return (
    <div className="mt-4 space-y-3">
      <p className="text-sm leading-relaxed text-alt-light">{study.summary}</p>
      {study.metric && (
        <p className="font-mono text-xs text-alt-muted">
          {study.metric.label} ·{' '}
          {study.metric.before && <span className="line-through decoration-alt-muted/60">{study.metric.before}</span>}
          {study.metric.before && ' → '}
          <span className="text-alt-accent">{study.metric.after}</span>
        </p>
      )}
      {study.status === 'written' ? (
        <dl className="space-y-2">
          {BEAT_LABELS.map(([key, label]) => (
            <div key={key} className="flex gap-3 text-sm text-alt-muted">
              <span className="mt-0.5 flex-shrink-0 text-alt-accent">▹</span>
              <div>
                <dt className="inline font-medium text-alt-light">{label}. </dt>
                <dd className="inline leading-relaxed">{study.beats[key]}</dd>
              </div>
            </div>
          ))}
        </dl>
      ) : (
        <p className="font-hand text-xl text-alt-accent-hover">✎ full write-up coming</p>
      )}
    </div>
  )
}
