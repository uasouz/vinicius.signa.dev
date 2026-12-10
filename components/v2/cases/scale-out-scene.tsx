import { clamp, easeInOut, lerp, ramp, stagger } from './motion'
import { COLOR, Node, SvgText, Tone } from './primitives'
import SceneFrame from './scene-frame'
import { SceneProps } from './scene-props'
import { defineTimeline } from './timeline'
import { useScenePlayback } from './use-scene-playback'

const TARGET_USERS = 200000
const HEIGHT = 262

const timeline = defineTimeline([
  { id: 'users', ms: 3000, caption: 'Weekly users stream in: millions of requests a day.' },
  { id: 'scale', ms: 3400, caption: 'Services scale out across 2 clouds and 11 accounts.' },
  { id: 'trust', ms: 2200, caption: 'Observed with Grafana and Loki, compliant with ISO-27001 and LGPD/GDPR.' },
])
const GROWTH_END = timeline.steps[1].end

const CLOUDS = [
  { label: 'cloud 1', y: 8 },
  { label: 'cloud 2', y: 112 },
]
const CLOUD_X = 170
const CLOUD_W = 266
const CLOUD_H = 96
const REPLICA_COUNT = 4
const REPLICA = { w: 48, h: 34, gap: 10 }
const BADGE_GAP = 12
const BADGE_SIZES = [
  { label: 'Grafana/Loki', w: 124 },
  { label: 'ISO 27001', w: 104 },
  { label: 'LGPD/GDPR', w: 104 },
]
const BADGES_WIDTH = BADGE_SIZES.reduce((sum, b) => sum + b.w, 0) + BADGE_GAP * (BADGE_SIZES.length - 1)
const BADGES = BADGE_SIZES.map((badge, i) => ({
  ...badge,
  x: (440 - BADGES_WIDTH) / 2 + BADGE_SIZES.slice(0, i).reduce((sum, b) => sum + b.w + BADGE_GAP, 0),
}))
const BADGE_Y = 220

const DOTS = 16
const DOT_PERIOD_MS = 1600

const cloudCenterY = (cloud: number) => CLOUDS[cloud].y + CLOUD_H / 2

function formatUsers(users: number, settled: boolean) {
  return `${Math.round(users).toLocaleString('en-US')}${settled ? '+' : ''}`
}

export default function ScaleOutScene({ study }: SceneProps) {
  const playback = useScenePlayback(timeline)
  const { frame } = playback
  const { at } = frame

  const growth = ramp(frame.elapsed, 0, GROWTH_END)
  const users = TARGET_USERS * easeInOut(growth)
  const settled = growth >= 1
  const reading = {
    value: formatUsers(users, settled),
    fill: users / TARGET_USERS,
    tone: (settled ? 'good' : 'accent') as Tone,
  }

  const cloud2In = ramp(at('scale'), 0.3, 0.55)
  const overloaded = at('users') > 0.5 && at('scale') < 0.1
  const replicaTone = (cloud: number, k: number): Tone => {
    if (at('scale') > 0.1 || cloud === 1) return 'good'
    return k === 0 && overloaded ? 'bad' : 'neutral'
  }
  const replicaIn = (cloud: number, k: number) => {
    if (cloud === 0) return k === 0 ? 1 : stagger(ramp(at('scale'), 0, 0.5), k - 1, REPLICA_COUNT - 1, 0.4)
    return stagger(ramp(at('scale'), 0.5, 1), k, REPLICA_COUNT, 0.4)
  }

  return (
    <SceneFrame study={study} timeline={timeline} playback={playback} height={HEIGHT} reading={reading}>
      <SvgText x={4} y={20} anchor="start" tone="muted">
        users
      </SvgText>

      {CLOUDS.map((cloud, c) => (
        <g key={cloud.label} opacity={c === 0 ? 1 : cloud2In}>
          <rect
            x={CLOUD_X}
            y={cloud.y}
            width={CLOUD_W}
            height={CLOUD_H}
            rx={8}
            fill={COLOR.card}
            fillOpacity={0.5}
            stroke={COLOR.neutral}
            strokeWidth={1.5}
          />
          <SvgText x={CLOUD_X + 12} y={cloud.y + 24} anchor="start" tone="accent">
            {cloud.label}
          </SvgText>
          <SvgText x={CLOUD_X + CLOUD_W - 12} y={cloud.y + 24} anchor="end" tone="muted">
            Go · Node.js
          </SvgText>
          {Array.from({ length: REPLICA_COUNT }, (_, k) => (
            <rect
              key={k}
              x={CLOUD_X + 12 + k * (REPLICA.w + REPLICA.gap)}
              y={cloud.y + 44}
              width={REPLICA.w}
              height={REPLICA.h}
              rx={6}
              fill={COLOR.card}
              stroke={COLOR[replicaTone(c, k)]}
              strokeWidth={2}
              opacity={replicaIn(c, k)}
            />
          ))}
        </g>
      ))}

      {Array.from({ length: DOTS }, (_, i) => {
        const cloud = i % 2
        const visible = cloud === 0 ? 1 : cloud2In > 0.6 ? 1 : 0
        const shown = i / DOTS < Math.max(growth, 0.15) ? visible : 0
        const u = (frame.elapsed / DOT_PERIOD_MS + i / DOTS) % 1
        const fromX = 8 + ((i * 17) % 30)
        const fromY = 34 + ((i * 53) % 190)
        const x = lerp(fromX, CLOUD_X - 4, u)
        const y = lerp(fromY, cloudCenterY(cloud), u)
        const fade = ramp(u, 0, 0.1) * (1 - ramp(u, 0.85, 1))
        return <circle key={i} cx={x} cy={y} r={4.5} fill={COLOR.accent} opacity={clamp(shown * fade)} />
      })}

      {BADGES.map((badge, i) => (
        <Node
          key={badge.label}
          x={badge.x}
          y={BADGE_Y}
          w={badge.w}
          h={32}
          label={badge.label}
          tone="good"
          opacity={stagger(at('trust'), i, BADGES.length, 0.5)}
        />
      ))}
    </SceneFrame>
  )
}
