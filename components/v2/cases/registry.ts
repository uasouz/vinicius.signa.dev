import { SceneKey } from '../../../types/case'
import { SceneComponent } from './scene-props'
import CaronsaleVoiceScene from './scenes/caronsale-voice'
import IarojusRagScene from './scenes/iarojus-rag'
import MatricesEnvsScene from './scenes/matrices-envs'
import NucashKotlinScene from './scenes/nucash-kotlin'
import NucashSearchScene from './scenes/nucash-search'
import PendingScene from './scenes/pending-scene'
import SasiWebhooksScene from './scenes/sasi-webhooks'

/** Every SceneKey needs an entry, so a new key without a scene fails to compile. */
export const SCENES: Record<SceneKey, SceneComponent> = {
  'nucash-search': NucashSearchScene,
  'nucash-kotlin': NucashKotlinScene,
  'nucash-microservices': PendingScene,
  'sasi-scheduling': PendingScene,
  'sasi-aws-org': PendingScene,
  'sasi-webhooks': SasiWebhooksScene,
  'sasi-alerts': PendingScene,
  'idwall-platform': PendingScene,
  'idwall-eib': PendingScene,
  'iarojus-rag': IarojusRagScene,
  'matrices-envs': MatricesEnvsScene,
  'caronsale-voice': CaronsaleVoiceScene,
}
