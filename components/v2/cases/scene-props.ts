import { ComponentType } from 'react'
import { CaseStudy } from '../../../types/case'

export interface SceneProps {
  study: CaseStudy
}

export type SceneComponent = ComponentType<SceneProps>
