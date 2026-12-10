import { CompanyId } from './me'

/** One scene per case. The registry in components/v2/cases/registry.ts maps each key to a component. */
export type SceneKey =
  | 'nucash-search'
  | 'nucash-kotlin'
  | 'nucash-microservices'
  | 'sasi-scheduling'
  | 'sasi-aws-org'
  | 'sasi-webhooks'
  | 'sasi-alerts'
  | 'idwall-platform'
  | 'idwall-eib'
  | 'iarojus-rag'
  | 'matrices-envs'
  | 'caronsale-voice'

export type CaseId = SceneKey

export interface CaseMetric {
  label: string
  /** Left out when there is no meaningful starting point, such as a scale figure. */
  before?: string
  after: string
}

export interface CaseBeats {
  problem: string
  approach: string
  result: string
}

interface CaseBase {
  id: CaseId
  company: CompanyId
  title: string
  summary: string
  metric?: CaseMetric
  scene: SceneKey
  /** Accessible name for the diagram: what it shows. */
  diagramLabel: string
}

/** A written case tells the whole story in three beats. */
export interface WrittenCase extends CaseBase {
  status: 'written'
  beats: CaseBeats
}

/** A coming case shows its summary and a note that the full write-up is on its way. */
export interface ComingCase extends CaseBase {
  status: 'coming'
}

export type CaseStudy = WrittenCase | ComingCase
