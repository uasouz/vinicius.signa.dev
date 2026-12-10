import { clamp, easeInOut, easeOut, ramp, stagger } from '../motion'
import { Callout } from '../iso/callout'
import { INK, TONES } from '../iso/palette'
import { Vec2, plateOrigin } from '../iso/projection'
import IsoScene, { useIso } from '../iso/scene'
import { IsoBox, IsoCylinder, IsoQuad, Plate, Shadow } from '../iso/shapes'
import { Frame, defineTimeline } from '../timeline'
import { SceneProps } from '../scene-props'
import { useSceneLoop } from '../use-scene-loop'

const TIMELINE = defineTimeline([
  { id: 'hybrid', caption: 'The legacy app: an HTML webview wrapped in an Ionic shell.', ms: 2600 },
  { id: 'lift', caption: 'The hybrid layer lifts out.', ms: 1700 },
  { id: 'native', caption: 'Native Kotlin layers drop into its place.', ms: 1900 },
  { id: 'crisp', caption: 'The UI renders natively and turns crisp.', ms: 1600 },
  { id: 'settle', caption: 'A native Android app, kept at around 15 MB.', ms: 3200 },
  { id: 'reset', caption: 'Rewind.', ms: 1600 },
] as const)
type Step = (typeof TIMELINE.steps)[number]['id']

const SIZE: Vec2 = [640, 440]
const UNIT = 30
const PLATE_SIZE = { w: 10, d: 6.6 }
const ORIGIN = plateOrigin(SIZE[0], PLATE_SIZE, UNIT, 156)

const PHONE = { x: 1.3, y: 0.6, w: 3.4, d: 5.4 }
const CHASSIS = { ...PHONE, z: 0, h: 0.4 }
/** Resting heights of each layer. Hybrid and native stacks share the footprint and swap places. */
const SHELL = { z: 1.05, h: 0.35 }
const WEBVIEW = { z: 1.9, h: 0.3 }
const KOTLIN = { z: 0.95, h: 0.38 }
const NATIVE_UI = { z: 1.75, h: 0.3 }
const LIFT_HEIGHT = 2.6
const DROP_HEIGHT = 3.4

const GAUGE = { x: 8.3, y: 2.1, r: 0.7, h: 3.0 }
/** Fill level of the ~15 MB mark, as a fraction of the gauge height. */
const MARK = 0.36
/** Scene-local filter that blurs the webview's UI. */
const BLUR = 'screen-blur'

function derive(frame: Frame<Step>) {
  const at = frame.at
  const step = frame.step.id
  const back = easeInOut(at('reset'))
  const lift = easeInOut(at('lift'))
  // Hybrid layers: lift out, then return during the reset.
  const hybridRaise = step === 'reset' ? (1 - back) * LIFT_HEIGHT : at('native') > 0 || step === 'lift' ? lift * LIFT_HEIGHT : 0
  const hybridOpacity = step === 'reset' ? back : 1 - ramp(at('lift'), 0.35, 1)
  // Native layers: drop in with a small overshoot, then rise out during the reset.
  const drop = at('native')
  const nativeRaise = step === 'reset' ? back * DROP_HEIGHT : (1 - backOut(drop)) * DROP_HEIGHT
  const nativeOpacity = step === 'reset' ? 1 - back : ramp(drop, 0, 0.3)
  const springP = clamp((frame.elapsed - TIMELINE.steps[2].start - 600) / 2600)
  const level = step === 'reset' ? MARK * (1 - back) : springP <= 0 ? 0 : MARK * (1 - Math.exp(-4.5 * springP) * Math.cos(10 * springP))
  return {
    step,
    hybridRaise,
    hybridOpacity,
    nativeRaise,
    nativeOpacity,
    crisp: step === 'reset' ? 1 - back : at('crisp'),
    level,
    mark: step === 'reset' ? 1 - back : ramp(at('crisp'), 0.4, 1),
    bob: Math.sin(frame.elapsed / 420) * 0.06,
    jitter: Math.sin(frame.elapsed / 90) * 0.04,
  }
}
type State = ReturnType<typeof derive>

export default function NucashKotlinScene({ study }: SceneProps) {
  const { ref, frame } = useSceneLoop(TIMELINE, 'settle')
  const s = derive(frame)
  const shellZ = SHELL.z + s.hybridRaise + s.bob
  const webZ = WEBVIEW.z + s.hybridRaise * 1.25 + s.bob * 1.4
  const kotlinZ = KOTLIN.z + s.nativeRaise
  const uiZ = NATIVE_UI.z + s.nativeRaise * 1.2
  return (
    <IsoScene study={study} frame={frame} loopRef={ref} size={SIZE} unit={UNIT} origin={ORIGIN}>
      <BlurDef blur={2.4 * (1 - s.crisp)} name={BLUR} />
      <Plate {...PLATE_SIZE} caption="IONIC → KOTLIN" />
      <Shadow {...CHASSIS} />
      <Shadow {...PHONE} z={0} h={0.9} opacity={0.3 * s.hybridOpacity * (1 - s.hybridRaise / (LIFT_HEIGHT * 1.4))} />
      <Shadow {...PHONE} z={0} h={0.9} opacity={0.3 * s.nativeOpacity} />
      <Shadow x={GAUGE.x - GAUGE.r} y={GAUGE.y - GAUGE.r} w={GAUGE.r * 2} d={GAUGE.r * 2} h={GAUGE.h} length={0.5} />

      <IsoBox {...CHASSIS} color={TONES.slate} />
      <IsoQuad face="top" x={PHONE.x + 0.15} y={PHONE.y + 0.15} z={CHASSIS.h} w={PHONE.w - 0.3} d={PHONE.d - 0.3} fill="#243a5e" stroke={INK} strokeWidth={0.8} />

      {/* Native stack, drawn bottom-up. */}
      <g opacity={s.nativeOpacity}>
        <IsoBox {...PHONE} z={kotlinZ} h={KOTLIN.h} color={TONES.amber} />
        <KotlinMark z={kotlinZ + KOTLIN.h} />
        <IsoBox {...PHONE} z={uiZ} h={NATIVE_UI.h} color={TONES.lavender} />
        <Screen z={uiZ + NATIVE_UI.h} s={s} crisp blurId={BLUR} />
      </g>

      {/* Hybrid stack, drawn bottom-up. */}
      <g opacity={s.hybridOpacity} transform={`translate(${(-s.hybridRaise * 14).toFixed(1)} 0)`}>
        <IsoBox {...PHONE} z={shellZ} h={SHELL.h} color={TONES.coral} />
        <IsoQuad face="top" x={PHONE.x + 0.3} y={PHONE.y + 0.3} z={shellZ + SHELL.h} w={PHONE.w - 0.6} d={PHONE.d - 0.6} fill="#8a3f3d" stroke={INK} strokeWidth={0.8} />
        <IsoBox {...PHONE} z={webZ} h={WEBVIEW.h} color={TONES.sky} />
        <Screen z={webZ + WEBVIEW.h} s={s} crisp={false} blurId={BLUR} />
        <Tag z={webZ + WEBVIEW.h} jitter={s.jitter} />
      </g>

      <Gauge s={s} />

      <Callout anchor={[PHONE.x, PHONE.y + PHONE.d * 0.45, webZ + 0.15]} dx={-34} dy={-40} title="HTML wrapper" sub="webview" ink="ice" opacity={s.hybridOpacity} />
      <Callout anchor={[PHONE.x, PHONE.y + PHONE.d * 0.85, shellZ + 0.15]} dx={-34} dy={4} title="Ionic shell" sub="hybrid container" ink="ice" opacity={s.hybridOpacity} />
      <Callout anchor={[PHONE.x, PHONE.y + PHONE.d * 0.45, uiZ + 0.15]} dx={-34} dy={-40} title="native UI" sub="android views" opacity={s.nativeOpacity} />
      <Callout anchor={[PHONE.x, PHONE.y + PHONE.d * 0.85, kotlinZ + 0.19]} dx={-34} dy={4} title="Kotlin" sub="compiled, native" opacity={s.nativeOpacity} />
      <Callout
        anchor={[GAUGE.x + GAUGE.r * 0.7, GAUGE.y + GAUGE.r * 0.7, GAUGE.h * MARK]}
        dx={44}
        dy={-12}
        title="~15 MB"
        sub="app size"
        opacity={s.mark}
      />
    </IsoScene>
  )
}

function BlurDef({ blur, name }: { blur: number; name: string }) {
  const iso = useIso()
  return (
    <defs>
      <filter id={iso.id(name)} x="-10%" y="-10%" width="120%" height="120%">
        <feGaussianBlur stdDeviation={blur.toFixed(2)} />
      </filter>
    </defs>
  )
}

/** Phone UI painted on a layer's top face: status bar, header, list rows, button. */
function Screen({ z, s, crisp, blurId }: { z: number; s: State; crisp: boolean; blurId: string }) {
  const iso = useIso()
  const { x, y, w } = PHONE
  const rowsIn = crisp ? s.crisp : 1
  const rows = [1.7, 2.45, 3.2]
  return (
    <g filter={crisp ? undefined : iso.ref(blurId)} opacity={crisp ? 1 : 0.85}>
      <IsoQuad face="top" x={x + 0.2} y={y + 0.2} z={z} w={w - 0.4} d={PHONE.d - 0.4} fill={crisp ? '#0e1f3d' : '#18406a'} />
      <IsoQuad face="top" x={x + 0.35} y={y + 0.35} z={z} w={w - 0.7} d={0.22} fill={crisp ? TONES.lavender : TONES.sky} opacity={0.7} />
      <IsoQuad face="top" x={x + 0.35} y={y + 0.75} z={z} w={w - 0.7} d={0.62} fill={crisp ? TONES.amber : '#cfe8ff'} opacity={crisp ? 0.9 * rowsIn : 0.6} />
      {rows.map((v, i) => {
        const p = crisp ? easeOut(stagger(rowsIn, i, rows.length, 0.5)) : 1
        return (
          <g key={v} opacity={p}>
            <IsoQuad face="top" x={x + 0.35} y={y + v} z={z} w={0.5} d={0.5} fill={crisp ? TONES.teal : '#cfe8ff'} opacity={0.85} />
            <IsoQuad face="top" x={x + 1.05} y={y + v + 0.08} z={z} w={(w - 1.45) * (crisp ? p : 1)} d={0.14} fill="#e6f1ff" opacity={0.8} />
            <IsoQuad face="top" x={x + 1.05} y={y + v + 0.3} z={z} w={(w - 2.0) * (crisp ? p : 1)} d={0.1} fill="#8fa3c7" opacity={0.8} />
          </g>
        )
      })}
      <IsoQuad face="top" x={x + 0.6} y={y + 4.15} z={z} w={w - 1.2} d={0.45} fill={crisp ? TONES.teal : '#cfe8ff'} opacity={crisp ? rowsIn : 0.6} />
    </g>
  )
}

/** "</>" drawn flat on the webview's top face. */
function Tag({ z, jitter }: { z: number; jitter: number }) {
  const iso = useIso()
  const cx = PHONE.x + PHONE.w / 2 + jitter
  const cy = PHONE.y + PHONE.d * 0.42
  const d = [
    iso.path([[cx - 0.55, cy - 0.35, z], [cx - 0.95, cy, z], [cx - 0.55, cy + 0.35, z]]),
    iso.path([[cx + 0.55, cy - 0.35, z], [cx + 0.95, cy, z], [cx + 0.55, cy + 0.35, z]]),
    iso.path([[cx + 0.25, cy - 0.45, z], [cx - 0.25, cy + 0.45, z]]),
  ]
  return (
    <g fill="none" stroke={TONES.coral} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
      {d.map((path) => (
        <path key={path} d={path} />
      ))}
    </g>
  )
}

/** A small "K" chevron on the Kotlin layer's top edge, visible through the gap. */
function KotlinMark({ z }: { z: number }) {
  const iso = useIso()
  const x = PHONE.x + PHONE.w - 0.55
  const y = PHONE.y + PHONE.d - 0.75
  return (
    <path
      d={iso.path([[x, y - 0.3, z], [x + 0.3, y, z], [x, y + 0.3, z]])}
      fill="none"
      stroke={INK}
      strokeWidth={2}
      strokeLinecap="round"
      opacity={0.6}
    />
  )
}

function Gauge({ s }: { s: State }) {
  const iso = useIso()
  const { x, y, r, h } = GAUGE
  const ticks = [0.2, MARK, 0.6, 0.8]
  return (
    <g>
      <IsoBox x={x - r - 0.15} y={y - r - 0.15} w={2 * r + 0.3} d={2 * r + 0.3} h={0.2} color={TONES.slate} />
      {s.level > 0.005 && <IsoCylinder x={x} y={y} z={0.2} r={r * 0.82} h={h * s.level} color={TONES.teal} />}
      <IsoCylinder x={x} y={y} z={0.2} r={r} h={h} color="#9fb7d9" opacity={0.18} />
      {ticks.map((t) => {
        const [x1, y1] = iso.at(x + r * 0.7, y + r * 0.7, 0.2 + h * t)
        const isMark = t === MARK
        return (
          <line
            key={t}
            x1={x1 - (isMark ? 9 : 5)}
            y1={y1}
            x2={x1 + (isMark ? 9 : 5)}
            y2={y1}
            stroke={isMark ? TONES.amber : '#8fa3c7'}
            strokeWidth={isMark ? 2 : 1}
            opacity={isMark ? 0.4 + 0.6 * s.mark : 0.6}
          />
        )
      })}
    </g>
  )
}

function backOut(p: number) {
  const c = 1.4
  return p <= 0 ? 0 : 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2)
}
