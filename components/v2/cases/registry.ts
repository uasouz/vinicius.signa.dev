import { SceneKey } from '../../../types/case'
import { SceneComponent } from './scene-props'
import PendingScene from './scenes/pending-scene'

/** Every SceneKey needs an entry, so a new key without a scene fails to compile. */
export const SCENES: Record<SceneKey, SceneComponent> = {
  'nucash-search': PendingScene,
  'nucash-kotlin': PendingScene,
  'nucash-microservices': PendingScene,
  'sasi-scheduling': PendingScene,
  'sasi-aws-org': PendingScene,
  'sasi-webhooks': PendingScene,
  'sasi-alerts': PendingScene,
  'idwall-platform': PendingScene,
  'idwall-eib': PendingScene,
  'iarojus-rag': PendingScene,
  'matrices-envs': PendingScene,
  'caronsale-voice': PendingScene,
}
