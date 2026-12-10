export type CaseId = 'nucash' | 'idwall' | 'sasi' | 'ai-arc'

/** Names a scene implementation. The registry in components/v2/cases maps each key to a component. */
export type SceneKey = 'search-latency' | 'platform-layer' | 'scale-out' | 'ai-arc'

export interface CaseMetric {
  label: string
  /** Leave out when there is no meaningful starting point, such as a scale figure. */
  before?: string
  after: string
  /** Short summary of the change, shown once the scene settles. */
  delta?: string
}

export interface CaseBeats {
  problem: string
  approach: string
  result: string
}

export interface CaseStudy {
  id: CaseId
  company: string
  period: string
  title: string
  /** One sentence in plain language. */
  summary: string
  metric: CaseMetric
  beats: CaseBeats
  scene: SceneKey
  /** Accessible name for the diagram: what it shows before and after. */
  diagramLabel: string
}
