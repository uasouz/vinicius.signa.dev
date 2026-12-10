import { CASES } from '../../constants/cases'
import { CaseStudy } from '../../types/case'
import { SCENES } from './cases/registry'

export function CaseScene({ study }: { study: CaseStudy }) {
  const Scene = SCENES[study.scene]
  return <Scene study={study} />
}

export function CaseHeader({ study }: { study: CaseStudy }) {
  return (
    <header>
      <p className="font-mono text-sm text-alt-accent">
        {study.company} <span className="text-alt-muted">· {study.period}</span>
      </p>
      <h3 className="mt-1 text-xl font-semibold text-alt-light">{study.title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-alt-muted">{study.summary}</p>
    </header>
  )
}

const BEAT_LABELS = [
  ['problem', 'Problem'],
  ['approach', 'Approach'],
  ['result', 'Result'],
] as const

export function CaseBeats({ study, className = '' }: { study: CaseStudy; className?: string }) {
  return (
    <dl className={`grid gap-4 ${className}`}>
      {BEAT_LABELS.map(([key, label]) => (
        <div key={key}>
          <dt className="font-mono text-xs uppercase tracking-wide text-alt-accent">{label}</dt>
          <dd className="mt-1 text-sm leading-relaxed text-alt-muted">{study.beats[key]}</dd>
        </div>
      ))}
    </dl>
  )
}

function CaseCard({ study }: { study: CaseStudy }) {
  return (
    <article
      id={`case-${study.id}`}
      className="relative rounded-lg border border-alt-border bg-alt-card p-3 transition-colors duration-300 hover:border-alt-accent/50 sm:p-6"
    >
      <CaseHeader study={study} />
      <div className="mt-5">
        <CaseScene study={study} />
      </div>
      <CaseBeats study={study} className="mt-5 md:grid-cols-3" />
    </article>
  )
}

export default function CaseStudies() {
  return (
    <div className="mt-8 space-y-6">
      {CASES.map((study) => (
        <CaseCard key={study.id} study={study} />
      ))}
    </div>
  )
}
