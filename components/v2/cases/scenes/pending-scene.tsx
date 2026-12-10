import { easeInOut } from '../motion'
import { Callout } from '../iso/callout'
import IsoScene from '../iso/scene'
import { IsoBox, Plate, Shadow } from '../iso/shapes'
import { TONES } from '../iso/palette'
import { Vec2, plateOrigin } from '../iso/projection'
import { MarbleOnTrack, Route, Track } from '../iso/track'
import { defineTimeline } from '../timeline'
import { SceneProps } from '../scene-props'
import { useSceneLoop } from '../use-scene-loop'

/** Placeholder for a case whose diorama is not built yet: a small plate and the case title. */

const SIZE: Vec2 = [640, 300]
const UNIT = 26
const W = 7
const D = 4
const ORIGIN = plateOrigin(SIZE[0], { w: W, d: D }, UNIT, 120)
const LOOP: Route = [[1, 1], [6, 1], [6, 3], [1, 3], [1, 1]]
const PEDESTAL = { x: 2.8, y: 1.6, w: 1.4, d: 0.8, h: 0.9 }

const TIMELINE = defineTimeline([{ id: 'idle', caption: 'Scene in progress.', ms: 6000 }] as const)

export default function PendingScene({ study }: SceneProps) {
  const { ref, frame } = useSceneLoop(TIMELINE, 'idle')
  return (
    <IsoScene study={study} frame={frame} loopRef={ref} size={SIZE} unit={UNIT} origin={ORIGIN}>
      <Plate w={W} d={D} caption="IN PROGRESS" />
      <Track route={LOOP} />
      <Shadow {...PEDESTAL} />
      <IsoBox {...PEDESTAL} color={TONES.slate} />
      <MarbleOnTrack route={LOOP} p={easeInOut(frame.at('idle'))} tone="amber" />
      <Callout anchor={[PEDESTAL.x + 0.7, PEDESTAL.y, PEDESTAL.h]} dx={-30} dy={-62} title={study.title} sub="full write-up coming" />
    </IsoScene>
  )
}
