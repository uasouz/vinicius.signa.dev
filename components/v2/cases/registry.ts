import { SceneKey } from '../../../types/case'
import { SceneComponent } from './scene-props'
import NucashKotlinScene from './scenes/nucash-kotlin'
import NucashSearchScene from './scenes/nucash-search'
import PendingScene from './scenes/pending-scene'
import SasiSchedulingScene from './scenes/sasi-scheduling'
import SasiWebhooksScene from './scenes/sasi-webhooks'

/** Every SceneKey needs an entry, so a new key without a scene fails to compile. */
export const SCENES: Record<SceneKey, SceneComponent> = {
  'nucash-search': NucashSearchScene,
  'nucash-kotlin': NucashKotlinScene,
  'nucash-microservices': PendingScene,
  'sasi-scheduling': SasiSchedulingScene,
  'sasi-aws-org': PendingScene,
  'sasi-webhooks': SasiWebhooksScene,
  'sasi-alerts': PendingScene,
  'idwall-platform': PendingScene,
  'idwall-eib': PendingScene,
  'iarojus-rag': PendingScene,
  'matrices-envs': PendingScene,
  'caronsale-voice': PendingScene,
}
