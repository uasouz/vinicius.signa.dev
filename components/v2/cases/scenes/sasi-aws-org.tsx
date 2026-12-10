import { clamp, easeInOut, easeOut, lerp, ramp, stagger } from '../motion'
import { Callout, HandNote, MonoLabel } from '../iso/callout'
import { INK, TONES, shade } from '../iso/palette'
import { Vec2, Vec3, ellipseRadii, plateOrigin } from '../iso/projection'
import IsoScene, { useIso } from '../iso/scene'
import { IsoBox, IsoQuad, IsoSlab, Plate, Shadow } from '../iso/shapes'
import { Marble } from '../iso/track'
import { Frame, defineTimeline } from '../timeline'
import { SceneProps } from '../scene-props'
import { useSceneLoop } from '../use-scene-loop'

const TIMELINE = defineTimeline([
  { id: 'root', caption: 'One organization root.', ms: 1800 },
  { id: 'ous', caption: 'Organizational units branch out beneath it.', ms: 1800 },
  { id: 'accounts', caption: 'Eleven accounts take their places in the OUs.', ms: 2600 },
  { id: 'policy', caption: 'Policies flow down from the root to every account.', ms: 3200 },
  { id: 'comply', caption: 'Every account inherits the same ISO-27001 and LGPD/GDPR guardrails.', ms: 2800 },
  { id: 'reset', caption: 'Rewind.', ms: 1800 },
] as const)
type Step = (typeof TIMELINE.steps)[number]['id']

const SIZE: Vec2 = [640, 410]
const UNIT = 26
const PLATE_SIZE = { w: 10.4, d: 10.4 }
const ORIGIN = plateOrigin(SIZE[0], PLATE_SIZE, UNIT, 100)

const ROOT = { x: 1.0, y: 1.0, z: 2.6, w: 1.8, d: 1.8, h: 1.25 }
const ROOT_C: Vec2 = [ROOT.x + ROOT.w / 2, ROOT.y + ROOT.d / 2]
const PLINTH = { x: 0.7, y: 0.7, w: 2.4, d: 2.4, h: 0.35 }
const COLUMN = { x: ROOT_C[0] - 0.3, y: ROOT_C[1] - 0.3, w: 0.6, d: 0.6, h: ROOT.z }
/** Where every policy beam leaves the root: the centre of its underside. */
const BEAM_FROM: Vec3 = [ROOT_C[0], ROOT_C[1], ROOT.z]

/** OU platforms fan out in a row across the screen (constant x + y), each raised on a post. */
const OU_CENTRES: Vec2[] = [[9.0, 3.1], [6.05, 6.05], [3.1, 9.0]]
const OU_SIZE = 2.5
const OU_Z = 0.9
const OU_H = 0.3
const OU_TOP = OU_Z + OU_H
const POST = 0.5

/** Account slots relative to their OU centre. Eleven in all; no OU is labelled with its count. */
const ACCOUNT = { w: 0.72, d: 0.72, h: 0.62 }
const SLOTS: Vec2[][] = [
  [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]],
  [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]],
  [[-0.55, -0.55], [0.55, -0.55], [0, 0.55]],
]
const ACCOUNTS = SLOTS.flatMap((slots, ou) =>
  slots.map(([dx, dy]) => ({ ou, cx: OU_CENTRES[ou][0] + dx, cy: OU_CENTRES[ou][1] + dy })),
)
  .map((a, i) => ({ ...a, i }))
  // Painter's order, back to front.
  .sort((a, b) => a.cx + a.cy - (b.cx + b.cy))
const ACCOUNT_COUNT = ACCOUNTS.length

/** Beam dashes slide a whole number of periods per loop, so the flow has no seam at the wrap. */
const DASH = 16
const FLOW = (DASH * 40) / TIMELINE.total

/** Progress windows inside 'policy' for OU i: the marble's trip down the beam, then sparks to its accounts. */
const tripWindow = (ou: number): Vec2 => [ou * 0.17, ou * 0.17 + 0.36]
const sparkWindow = (ou: number): Vec2 => [ou * 0.17 + 0.36, ou * 0.17 + 0.62]

function derive(frame: Frame<Step>) {
  const at = frame.at
  const env = 1 - easeInOut(at('reset'))
  const policy = at('policy')
  const reset = at('reset')
  const ous = OU_CENTRES.map((_, i) => easeOut(stagger(at('ous'), i, 3, 0.6)) * (1 - easeInOut(stagger(reset, i, 3, 0.5))))
  const accounts = ACCOUNTS.map((a) => {
    const drop = easeOut(stagger(at('accounts'), a.i, ACCOUNT_COUNT, 0.3))
    const lift = easeInOut(stagger(ramp(reset, 0, 0.7), a.i, ACCOUNT_COUNT, 0.4))
    const s1 = sparkWindow(a.ou)[1]
    return { ...a, present: drop * (1 - lift), lit: ramp(policy, s1 - 0.04, s1) * (1 - lift) }
  })
  return {
    step: frame.step.id,
    elapsed: frame.elapsed,
    env,
    rootPulse: frame.step.id === 'root' ? at('root') : 0,
    ous,
    accounts,
    policy,
    beams: OU_CENTRES.map((_, i) => easeInOut(ramp(policy, ...tripWindow(i))) * env),
    comply: easeOut(at('comply')) * env,
    count: accounts.filter((a) => a.present >= 0.5).length,
  }
}
type State = ReturnType<typeof derive>

export default function SasiAwsOrgScene({ study }: SceneProps) {
  const { ref, frame } = useSceneLoop(TIMELINE, 'comply')
  const s = derive(frame)
  return (
    <IsoScene study={study} frame={frame} loopRef={ref} size={SIZE} unit={UNIT} origin={ORIGIN}>
      <Plate {...PLATE_SIZE} caption="ONE ORGANIZATION" />
      <Shadow {...PLINTH} />
      <Shadow {...ROOT} h={ROOT.z + ROOT.h} z={0} />
      {OU_CENTRES.map(([cx, cy], i) => (
        <Shadow key={i} x={cx - OU_SIZE / 2} y={cy - OU_SIZE / 2} w={OU_SIZE} d={OU_SIZE} h={OU_TOP * s.ous[i]} opacity={0.4 * s.ous[i]} />
      ))}

      <Root s={s} />
      {OU_CENTRES.map((c, i) => (
        <OuPlatform key={i} centre={c} rise={s.ous[i]} />
      ))}
      <Beams s={s} />
      {s.accounts.map((a) => (
        <Account key={a.i} cx={a.cx} cy={a.cy} lift={s.ous[a.ou]} present={a.present} lit={a.lit} />
      ))}
      <PolicyMarbles s={s} />

      <Readout s={s} />
      <Compliance s={s} />
      <Callout anchor={[ROOT.x, ROOT.y + ROOT.d, ROOT.z + ROOT.h]} dx={-40} dy={-6} title="org root" sub="one organization" />
      <Callout
        anchor={[OU_CENTRES[1][0], OU_CENTRES[1][1] + OU_SIZE / 2, OU_Z]}
        dx={40}
        dy={44}
        title="OUs"
        sub="organizational units"
        ink="ice"
        opacity={ramp(s.ous[1], 0.6, 1)}
      />
      <Callout
        anchor={[OU_CENTRES[0][0] + 0.55, OU_CENTRES[0][1] - 0.2, OU_TOP + ACCOUNT.h]}
        dx={30}
        dy={-58}
        title="accounts"
        sub="eleven in all"
        ink="ice"
        opacity={ramp(s.accounts.find((a) => a.ou === 0)?.present ?? 0, 0.6, 1)}
      />
      <Callout
        anchor={beamPoint(2, 0.5)}
        dx={-30}
        dy={-18}
        title="policies"
        sub="inherited down the tree"
        opacity={ramp(s.beams[2], 0.5, 1)}
      />
    </IsoScene>
  )
}

function ouTop(ou: number): Vec3 {
  return [OU_CENTRES[ou][0], OU_CENTRES[ou][1], OU_TOP]
}

/** A point at fraction p along the beam from the root to OU `ou`. */
function beamPoint(ou: number, p: number): Vec3 {
  const to = ouTop(ou)
  return [lerp(BEAM_FROM[0], to[0], p), lerp(BEAM_FROM[1], to[1], p), lerp(BEAM_FROM[2], to[2], p)]
}

function Root({ s }: { s: State }) {
  const iso = useIso()
  const [cx, cy] = iso.at(ROOT_C[0], ROOT_C[1], ROOT.z + ROOT.h)
  const [rx, ry] = ellipseRadii(1.2 + 1.4 * s.rootPulse, iso.unit)
  const face = ROOT.y + ROOT.d
  // A small tree glyph on the root's front face: one node over three.
  const node = (x: number, z: number) => <IsoQuad face="left" x={ROOT.x + x} y={face} z={ROOT.z + z} w={0.26} h={0.2} fill={INK} opacity={0.75} />
  const [ax, ay] = iso.at(ROOT.x + 0.9, face, ROOT.z + 0.82)
  const branch = [0.35, 0.9, 1.45].map((x) => iso.at(ROOT.x + x, face, ROOT.z + 0.5))
  return (
    <g>
      <IsoSlab {...PLINTH} color={TONES.slate} grooves={1} />
      <IsoBox {...COLUMN} z={PLINTH.h} h={ROOT.z - PLINTH.h} color={shade(TONES.slate, -0.1)} />
      {s.rootPulse > 0 && (
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={TONES.amber} strokeWidth={1.5} opacity={1 - s.rootPulse} />
      )}
      <IsoBox {...ROOT} color={TONES.amber} />
      {branch.map(([bx, by], i) => (
        <line key={i} x1={ax} y1={ay} x2={bx} y2={by} stroke={INK} strokeWidth={1} opacity={0.6} />
      ))}
      {node(0.77, 0.82)}
      {[0.22, 0.77, 1.32].map((x) => (
        <g key={x}>{node(x, 0.3)}</g>
      ))}
    </g>
  )
}

function OuPlatform({ centre: [cx, cy], rise }: { centre: Vec2; rise: number }) {
  const x = cx - OU_SIZE / 2
  const y = cy - OU_SIZE / 2
  if (rise <= 0.01) {
    return <IsoQuad face="top" x={x} y={y} z={0} w={OU_SIZE} d={OU_SIZE} fill="none" stroke="#3d5a85" strokeWidth={1} strokeDasharray="3 3" />
  }
  const z = OU_Z * rise
  return (
    <g opacity={0.35 + 0.65 * rise}>
      <IsoBox x={cx - POST / 2} y={cy - POST / 2} w={POST} d={POST} h={z} color={shade(TONES.lavender, -0.3)} />
      <IsoSlab x={x} y={y} z={z} w={OU_SIZE} d={OU_SIZE} h={OU_H} color={TONES.lavender} grooves={1} />
    </g>
  )
}

function Account({ cx, cy, lift, present, lit }: { cx: number; cy: number; lift: number; present: number; lit: number }) {
  const iso = useIso()
  const top = OU_Z * lift + OU_H
  const x = cx - ACCOUNT.w / 2
  const y = cy - ACCOUNT.d / 2
  if (present <= 0.01) {
    if (lift < 0.99) return null
    return <IsoQuad face="top" x={x} y={y} z={top} w={ACCOUNT.w} d={ACCOUNT.d} fill="none" stroke="#e6ecff" strokeWidth={0.8} strokeDasharray="2 2" opacity={0.5} />
  }
  const z = top + (1 - present) * 1.6
  const color = lit > 0 ? mix(TONES.slate, TONES.teal, lit) : TONES.slate
  const [gx, gy] = iso.at(cx, cy, z + ACCOUNT.h)
  return (
    <g opacity={present}>
      {lit > 0 && <ellipse cx={gx} cy={gy} rx={12} ry={7} fill={TONES.teal} opacity={0.45 * lit} filter={iso.ref('glow')} />}
      <IsoBox x={x} y={y} z={z} w={ACCOUNT.w} d={ACCOUNT.d} h={ACCOUNT.h} color={color} />
      <IsoQuad face="left" x={x + 0.16} y={y + ACCOUNT.d} z={z + 0.22} w={ACCOUNT.w - 0.32} h={0.12} fill={INK} opacity={0.5} />
    </g>
  )
}

function Beams({ s }: { s: State }) {
  const iso = useIso()
  const [fx, fy] = iso.at(...BEAM_FROM)
  return (
    <g strokeLinecap="round">
      {s.beams.map((b, i) => {
        if (b <= 0) return null
        const [tx, ty] = iso.at(...ouTop(i))
        const ex = lerp(fx, tx, b)
        const ey = lerp(fy, ty, b)
        return (
          <g key={i}>
            <line x1={fx} y1={fy} x2={ex} y2={ey} stroke={TONES.lavender} strokeWidth={7} opacity={0.3} filter={iso.ref('glow')} />
            <line x1={fx} y1={fy} x2={ex} y2={ey} stroke={shade(TONES.lavender, 0.4)} strokeWidth={1.6} opacity={0.9} />
            <line
              x1={fx}
              y1={fy}
              x2={ex}
              y2={ey}
              stroke="#ffffff"
              strokeWidth={2.2}
              strokeDasharray={`3 ${DASH - 3}`}
              strokeDashoffset={-s.elapsed * FLOW}
              opacity={0.8 * s.env}
            />
          </g>
        )
      })}
    </g>
  )
}

/** One marble rides each beam down during 'policy', then sparks hop from the OU to each of its accounts. */
function PolicyMarbles({ s }: { s: State }) {
  if (s.step !== 'policy') return null
  return (
    <g>
      {OU_CENTRES.map((_, ou) => {
        const trip = ramp(s.policy, ...tripWindow(ou))
        const spark = ramp(s.policy, ...sparkWindow(ou))
        return (
          <g key={ou}>
            {trip > 0 && trip < 1 && (
              <Marble at={beamPoint(ou, easeInOut(trip))} trail={[0.08, 0.16, 0.24].map((d) => beamPoint(ou, easeInOut(clamp(trip - d))))} tone="lavender" />
            )}
            {spark > 0 &&
              spark < 1 &&
              s.accounts
                .filter((a) => a.ou === ou)
                .map((a) => <Marble key={a.i} at={sparkAt(ou, a.cx, a.cy, easeInOut(spark))} tone="teal" r={4.5} />)}
          </g>
        )
      })}
    </g>
  )
}

function sparkAt(ou: number, cx: number, cy: number, p: number): Vec3 {
  const [ox, oy, oz] = ouTop(ou)
  return [lerp(ox, cx, p), lerp(oy, cy, p), oz + 0.25 + lerp(0, ACCOUNT.h, p) + 0.7 * Math.sin(Math.PI * p)]
}

function Readout({ s }: { s: State }) {
  const iso = useIso()
  return (
    <g>
      <MonoLabel x={28} y={36}>
        accounts
      </MonoLabel>
      <HandNote x={26} y={80} size={44} color={s.count === ACCOUNT_COUNT ? TONES.teal : '#ccd6f6'}>
        {s.count}
      </HandNote>
      {/* Mono text grows on phones; keep its cap height clear of the number. */}
      <MonoLabel x={28} y={86 + iso.text(8.5) * 1.3}>
        across 2 clouds
      </MonoLabel>
    </g>
  )
}

/** Two guardrails that tick on once every account carries the policies. */
function Compliance({ s }: { s: State }) {
  const iso = useIso()
  const size = iso.text(8.5)
  return (
    <g>
      {['ISO-27001', 'LGPD / GDPR'].map((label, i) => {
        const on = ramp(s.comply, i * 0.25, i * 0.25 + 0.4)
        const y = 36 + i * size * 2
        const x = 612
        const box = size * 1.1
        return (
          <g key={label} opacity={0.35 + 0.65 * on}>
            <MonoLabel x={x - box - 8} y={y} anchor="end" color={on > 0.5 ? '#ccd6f6' : undefined}>
              {label}
            </MonoLabel>
            <rect x={x - box} y={y - box * 0.85} width={box} height={box} rx={2} fill="none" stroke={on > 0 ? TONES.teal : '#5b7399'} strokeWidth={1.2} />
            {on > 0 && (
              <path
                d={`M${x - box * 0.78},${y - box * 0.35} L${x - box * 0.55},${y - box * 0.12} L${x - box * 0.18},${y - box * 0.68}`}
                fill="none"
                stroke={TONES.teal}
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - on}
              />
            )}
          </g>
        )
      })}
    </g>
  )
}

function mix(a: string, b: string, p: number) {
  const pa = parseInt(a.slice(1), 16)
  const pb = parseInt(b.slice(1), 16)
  const ch = (shift: number) => Math.round(lerp((pa >> shift) & 255, (pb >> shift) & 255, clamp(p)))
  return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)
}
