import { SceneKey } from '../../../types/case'
import { SceneComponent } from './scene-props'
import IdwallEibScene from './scenes/idwall-eib'
import IdwallPlatformScene from './scenes/idwall-platform'
import NucashKotlinScene from './scenes/nucash-kotlin'
import NucashMicroservicesScene from './scenes/nucash-microservices'
import NucashSearchScene from './scenes/nucash-search'
import PendingScene from './scenes/pending-scene'
import SasiWebhooksScene from './scenes/sasi-webhooks'

/** Every SceneKey needs an entry, so a new key without a scene fails to compile. */
export const SCENES: Record<SceneKey, SceneComponent> = {
  'nucash-search': NucashSearchScene,
  'nucash-kotlin': NucashKotlinScene,
  'nucash-microservices': NucashMicroservicesScene,
  'sasi-scheduling': PendingScene,
  'sasi-aws-org': PendingScene,
  'sasi-webhooks': SasiWebhooksScene,
  'sasi-alerts': PendingScene,
  'idwall-platform': IdwallPlatformScene,
  'idwall-eib': IdwallEibScene,
  'iarojus-rag': PendingScene,
  'matrices-envs': PendingScene,
  'caronsale-voice': PendingScene,
}
