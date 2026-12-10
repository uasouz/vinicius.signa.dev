import { SceneKey } from '../../../types/case'
import { SceneComponent } from './scene-props'
import CaronsaleVoiceScene from './scenes/caronsale-voice'
import IarojusRagScene from './scenes/iarojus-rag'
import IdwallEibScene from './scenes/idwall-eib'
import IdwallPlatformScene from './scenes/idwall-platform'
import MatricesEnvsScene from './scenes/matrices-envs'
import NucashKotlinScene from './scenes/nucash-kotlin'
import NucashMicroservicesScene from './scenes/nucash-microservices'
import NucashSearchScene from './scenes/nucash-search'
import SasiAlertsScene from './scenes/sasi-alerts'
import SasiAwsOrgScene from './scenes/sasi-aws-org'
import SasiSchedulingScene from './scenes/sasi-scheduling'
import SasiWebhooksScene from './scenes/sasi-webhooks'

/** Every SceneKey needs an entry, so a new key without a scene fails to compile. */
export const SCENES: Record<SceneKey, SceneComponent> = {
  'nucash-search': NucashSearchScene,
  'nucash-kotlin': NucashKotlinScene,
  'nucash-microservices': NucashMicroservicesScene,
  'sasi-scheduling': SasiSchedulingScene,
  'sasi-aws-org': SasiAwsOrgScene,
  'sasi-webhooks': SasiWebhooksScene,
  'sasi-alerts': SasiAlertsScene,
  'idwall-platform': IdwallPlatformScene,
  'idwall-eib': IdwallEibScene,
  'iarojus-rag': IarojusRagScene,
  'matrices-envs': MatricesEnvsScene,
  'caronsale-voice': CaronsaleVoiceScene,
}
