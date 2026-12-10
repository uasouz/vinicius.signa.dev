import { clamp, easeInOut, easeOut, lerp, ramp } from '../motion'
import { Callout, HandNote, MonoLabel } from '../iso/callout'
import { TONES, shade } from '../iso/palette'
import { Vec2, Vec3, plateOrigin } from '../iso/projection'
import IsoScene, { useIso } from '../iso/scene'
import { IsoBox, IsoQuad, IsoSlab, Plate, Shadow } from '../iso/shapes'
import { Marble } from '../iso/track'
import { Frame, defineTimeline } from '../timeline'
import { SceneProps } from '../scene-props'
import { useSceneLoop } from '../use-scene-loop'

const TIMELINE = defineTimeline([
  { id: 'build', caption: 'Each team builds its own auth, observability and orchestration first.', ms: 4600 },
  { id: 'ship', caption: 'Only then does it ship: about 12 weeks.', ms: 1300 },
  { id: 'merge', caption: 'Those blocks slide down into one shared platform.', ms: 2800 },
  { id: 'fast', caption: 'Teams build only their product on top, and ship in 2 weeks.', ms: 3600 },
  { id: 'settle', caption: '12 weeks → 2 weeks.', ms: 2000 },
  { id: 'reset', caption: 'Rewind.', ms: 1400 },
] as const)
type Step = (typeof TIMELINE.steps)[number]['id']
const STEP_S = Object.fromEntries(TIMELINE.steps.map((s) => [s.id, { start: s.start / 1000, end: s.end / 1000 }])) as Record<
  Step,
  { start: number; end: number }
>

const SIZE: Vec2 = [640, 440]
const UNIT = 24
const PLATE_SIZE = { w: 14.4, d: 8.2 }
const ORIGIN = plateOrigin(SIZE[0], PLATE_SIZE, UNIT, 130)

const TEAM_X = [1.4, 6.0, 10.6]
const TEAM = { y: 2.7, w: 2.4, d: 2.4 }
/** Bottom to top: the blocks every team used to build for itself. */
const LAYERS = [
  { name: 'orchestration', color: TONES.lavender },
  { name: 'observability', color: TONES.sky },
  { name: 'auth', color: TONES.coral },
] as const
const FLOOR_H = 0.85
const STRATUM_H = 0.32
const PRODUCT_H = 1.0
const DECK_H = 0.3
const SLAB = { x: 0.8, y: 2.2, w: 12.8, d: 3.4 }
/** The slab is cut where neighbouring teams meet, so each team's floor widens into its own segment. */
const SEGMENTS: Vec2[] = TEAM_X.map((x, i) => [
  i === 0 ? SLAB.x : (TEAM_X[i - 1] + TEAM.w + x) / 2,
  i === TEAM_X.length - 1 ? SLAB.x + SLAB.w : (x + TEAM.w + TEAM_X[i + 1]) / 2,
])

/* Each floor drops in one after another; the product floor is the last. */
const FLOOR_AT = (team: number, level: number) => 0.3 + team * 0.35 + level * 0.9
const DROP_S = 0.4

/* Launches: one per team after the slow build, then a steady cadence on the platform. */
const LAUNCH_S = 1.1
const LAUNCHES: Array<{ team: number; at: number }> = TEAM_X.map((_, team) => ({ team, at: STEP_S.ship.start + team * 0.25 }))
for (let k = 0; ; k++) {
  const at = STEP_S.fast.start + 0.3 + k * 0.95
  if (at > STEP_S.settle.end - LAUNCH_S) break
  TEAM_X.forEach((_, team) => LAUNCHES.push({ team, at: at + team * 0.3 }))
}

/** Values every part of the scene reads, derived once per frame. */
function derive(frame: Frame<Step>) {
  const at = frame.at
  const sink = 1 - easeInOut(at('reset'))
  const press = easeInOut(ramp(at('merge'), 0.45, 1))
  const floorH = lerp(FLOOR_H, STRATUM_H, press) * sink
  const deckH = DECK_H * press * sink
  return {
    t: frame.elapsed / 1000,
    join: easeInOut(ramp(at('merge'), 0, 0.5)),
    floorH,
    deckH,
    productZ: LAYERS.length * floorH + deckH,
    productH: PRODUCT_H * sink,
    after: easeInOut(ramp(at('fast'), 0, 0.25)) * (1 - easeInOut(ramp(at('reset'), 0.3, 1))),
    layerLabels: ramp(at('build'), 0.3, 0.5) * (1 - ramp(at('merge'), 0, 0.25)),
    platformLabel: ramp(at('merge'), 0.8, 1) * (1 - ramp(at('reset'), 0, 0.4)),
    productLabel: ramp(at('build'), 0.75, 0.9) * (1 - ramp(at('reset'), 0, 0.4)),
  }
}
type State = ReturnType<typeof derive>

/** How far a floor has dropped into place, 0..1. */
const landed = (t: number, team: number, level: number) => easeOut(clamp((t - FLOOR_AT(team, level)) / DROP_S))

export default function IdwallPlatformScene({ study }: SceneProps) {
  const { ref, frame } = useSceneLoop(TIMELINE, 'settle')
  const s = derive(frame)
  const merged = s.join >= 1
  const live = LAUNCHES.filter((l) => s.t >= l.at && s.t < l.at + LAUNCH_S)
  const flash = TEAM_X.map((_, team) => Math.max(0, ...live.filter((l) => l.team === team).map((l) => 1 - ramp(s.t - l.at, 0, 0.35))))
  const mid = TEAM_X[1] + TEAM.w / 2

  return (
    <IsoScene study={study} frame={frame} loopRef={ref} size={SIZE} unit={UNIT} origin={ORIGIN}>
      <Plate {...PLATE_SIZE} caption="SHARED PLATFORM" />
      {merged ? (
        <Shadow {...SLAB} h={s.productZ} />
      ) : (
        TEAM_X.map((x, i) => <Shadow key={i} x={x} y={TEAM.y} w={TEAM.w} d={TEAM.d} h={s.productZ + s.productH} />)
      )}
      {TEAM_X.map((x, i) => (
        <Shadow key={i} x={x} y={TEAM.y} w={TEAM.w} d={TEAM.d} z={s.productZ} h={s.productH} opacity={merged ? 0.3 : 0} />
      ))}
      {TEAM_X.map((x) => (
        <IsoQuad key={x} face="top" x={x} y={TEAM.y} z={0} w={TEAM.w} d={TEAM.d} fill="none" stroke="#3d5a85" strokeWidth={1} strokeDasharray="3 3" />
      ))}

      {merged ? (
        <Platform s={s} />
      ) : (
        TEAM_X.map((_, team) => (
          <g key={team}>
            {LAYERS.map((layer, level) => (
              <Floor key={level} s={s} team={team} level={level} color={layer.color} />
            ))}
          </g>
        ))
      )}
      {TEAM_X.map((_, team) => (
        <Product key={team} s={s} team={team} flash={flash[team]} />
      ))}
      {live.map((l) => (
        <Launch key={`${l.team}-${l.at}`} team={l.team} p={(s.t - l.at) / LAUNCH_S} s={s} />
      ))}

      <Readout s={s} />
      {LAYERS.map((layer, level) => (
        <Callout
          key={layer.name}
          anchor={[TEAM_X[0] + 0.9 - level * 0.3, TEAM.y + TEAM.d, (level + 0.5) * FLOOR_H]}
          dx={-40 - level * 6}
          dy={-14 - level * 26}
          title={layer.name}
          sub="per team"
          opacity={s.layerLabels}
        />
      ))}
      <Callout
        anchor={[SLAB.x + SLAB.w, SLAB.y + 2.3, s.productZ - DECK_H / 2]}
        dx={24}
        dy={70}
        title="shared platform"
        sub="for every team"
        opacity={s.platformLabel}
      />
      <Callout
        anchor={[mid, TEAM.y + TEAM.d / 2, s.productZ + s.productH]}
        dx={30}
        dy={-40}
        title="product teams"
        sub="ship their own code"
        ink="ice"
        opacity={s.productLabel}
      />
    </IsoScene>
  )
}

/** One team's own utility floor; during the merge it widens into that team's segment of the shared slab. */
function Floor({ s, team, level, color }: { s: State; team: number; level: number; color: string }) {
  const drop = landed(s.t, team, level)
  if (drop <= 0 || s.floorH <= 0.01) return null
  const [segL, segR] = SEGMENTS[team]
  const x = lerp(TEAM_X[team], segL, s.join)
  const right = lerp(TEAM_X[team] + TEAM.w, segR, s.join)
  const y = lerp(TEAM.y, SLAB.y, s.join)
  const d = lerp(TEAM.d, SLAB.d, s.join)
  return <IsoBox x={x} y={y} z={level * s.floorH + (1 - drop) * 1.2} w={right - x} d={d} h={s.floorH} color={color} opacity={drop} />
}

/** After the merge: the three shared layers as one slab, under an amber deck. */
function Platform({ s }: { s: State }) {
  if (s.floorH <= 0.01) return null
  return (
    <g>
      {LAYERS.map((layer, level) => (
        <IsoBox key={level} {...SLAB} z={level * s.floorH} h={s.floorH} color={layer.color} />
      ))}
      {s.deckH > 0.01 && <IsoSlab {...SLAB} z={LAYERS.length * s.floorH} h={s.deckH} color={TONES.amber} grooves={0} />}
    </g>
  )
}

/** The team's own product: the top floor, with two windows, flashing when it ships. */
function Product({ s, team, flash }: { s: State; team: number; flash: number }) {
  const drop = landed(s.t, team, LAYERS.length)
  if (drop <= 0 || s.productH <= 0.01) return null
  const x = TEAM_X[team]
  const z = s.productZ + (1 - drop) * 1.2
  const face = TEAM.y + TEAM.d
  const color = flash > 0 ? shade(TONES.teal, 0.5 * flash) : TONES.teal
  return (
    <g opacity={drop}>
      <IsoBox x={x} y={TEAM.y} z={z} w={TEAM.w} d={TEAM.d} h={s.productH} color={color} />
      {[0.35, 1.3].map((wx) => (
        <IsoQuad key={wx} face="left" x={x + wx} y={face} z={z + s.productH * 0.3} w={0.75} h={s.productH * 0.42} fill="#0b2545" opacity={0.85} />
      ))}
    </g>
  )
}

/** A release leaving a team: a marble rising off the product's roof. */
function Launch({ team, p, s }: { team: number; p: number; s: State }) {
  const iso = useIso()
  const cx = TEAM_X[team] + TEAM.w / 2
  const cy = TEAM.y + TEAM.d / 2
  const roof = s.productZ + s.productH
  const at = (q: number): Vec3 => [cx, cy, roof + 0.25 + 2.6 * easeOut(clamp(q))]
  const [rx, ry] = iso.at(cx, cy, roof)
  const ring = 10 + 22 * easeOut(clamp(p / 0.5))
  return (
    <g>
      {p < 0.5 && <ellipse cx={rx} cy={ry} rx={ring} ry={ring * 0.55} fill="none" stroke={TONES.teal} strokeWidth={1.5} opacity={1 - p / 0.5} />}
      <Marble at={at(p)} trail={[0.05, 0.1, 0.15].map((d) => at(p - d))} tone="teal" ground={roof} opacity={1 - ramp(p, 0.6, 1)} />
    </g>
  )
}

function Readout({ s }: { s: State }) {
  return (
    <g>
      <MonoLabel x={612} y={36} anchor="end">
        delivery time
      </MonoLabel>
      <HandNote x={614} y={78} size={44} anchor="end" color={TONES.coral} opacity={1 - s.after}>
        12 weeks
      </HandNote>
      <HandNote x={614} y={78} size={44} anchor="end" color={TONES.teal} opacity={s.after}>
        2 weeks
      </HandNote>
    </g>
  )
}
