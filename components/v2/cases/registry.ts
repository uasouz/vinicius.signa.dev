import { SceneKey } from '../../../types/case'
import AiArcScene from './ai-arc-scene'
import PlatformLayerScene from './platform-layer-scene'
import ScaleOutScene from './scale-out-scene'
import { SceneComponent } from './scene-props'
import SearchLatencyScene from './search-latency-scene'

/** Every SceneKey must have a component here, so adding a key without a scene fails to compile. */
export const SCENES: Record<SceneKey, SceneComponent> = {
  'search-latency': SearchLatencyScene,
  'platform-layer': PlatformLayerScene,
  'scale-out': ScaleOutScene,
  'ai-arc': AiArcScene,
}
