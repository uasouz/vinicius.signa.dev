import { useCallback, useEffect, useRef, useState } from 'react'
import { HAND, INK, TONES, shade } from '../cases/iso/palette'
import { Bookshelf, CV_BOOK, CvBook, NEURO_ANCHOR } from './bookshelf'
import { Cable } from './cable'
import { WallClock } from './clock'
import { SCREEN } from './code'
import { DIE_BOX, DIE_CENTER, Die } from './die'
import { Chair, DESK, Desk, Dumbbells, ENVELOPE, Envelope, LampBack, LampHead, Laptop, LetterTray, Mug, Rug } from './furniture'
import { BED, DOG_HEAD, Dog } from './dog'
import { ROOM, U, VIEW, at, bounds, corners, pts } from './geometry'
import { Callout, Hot } from './hot'
import { LoopContext, useFrame, useStageLoop } from './loop'
import { MON, Monitor } from './monitor'
import { Pegboards } from './pegboard'
import { DeskPC } from './pc'
import { Rack } from './rack'
import { FigCaption, Shell, WIN, Window } from './shell'
import { LOOKS, Phase, useLocalTime } from './time'
import styles from './workshop.module.css'

/** Text never renders below this many CSS px; Caveat needs a higher floor. */
const MIN_PX = 11
const HAND_MIN_PX = 14
/** Below this many CSS px per viewBox px the stage is compact: sub-labels hide. */
const COMPACT = 0.75

const SKIES: Phase[] = ['night', 'dawn', 'day', 'dusk']

type HotId = 'monitor' | 'cv' | 'mail' | 'dog' | 'd20'
/** Things that only show a callout on hover; not links, so not focusable. */
type PeekId = 'neuro'

const BOX = {
  monitor: bounds(corners(MON.x, MON.y, MON.z, MON.w, MON.d, MON.h), 5),
  cv: bounds(corners(CV_BOOK.x, CV_BOOK.y, CV_BOOK.z, CV_BOOK.w + 0.1, CV_BOOK.d, CV_BOOK.h), 4),
  mail: bounds(corners(ENVELOPE.x, ENVELOPE.y, ENVELOPE.z, ENVELOPE.w, 0.01, ENVELOPE.h), 5),
  dog: (() => {
    const [cx, cy] = at(BED.x, BED.y, 0)
    return { x: cx - 52, y: cy - 44, w: 100, h: 68 }
  })(),
  d20: DIE_BOX,
}

type CalloutSpec = { anchor: [number, number]; dx: number; dy: number; title: string; sub?: string; side?: 'left' | 'right' }
const pt = (x: number, y: number, z: number) => at(x, y, z) as [number, number]
/** Monitor and CV labels sit in the empty space above the walls; the others stay close to their object. */
const CALLOUTS: Record<HotId | PeekId, CalloutSpec> = {
  monitor: { anchor: pt(MON.x + MON.w * 0.5, MON.y + MON.d, MON.z + MON.h + 0.02), dx: 30, dy: -110, title: 'my work →', sub: 'case studies' },
  cv: { anchor: pt(CV_BOOK.x + CV_BOOK.w, CV_BOOK.y + CV_BOOK.d / 2, CV_BOOK.z + CV_BOOK.h), dx: -78, dy: -100, title: 'résumé ↗', sub: 'opens the pdf' },
  mail: { anchor: pt(ENVELOPE.x + ENVELOPE.w * 0.75, ENVELOPE.y, ENVELOPE.z + ENVELOPE.h), dx: 22, dy: -28, title: 'say hi', sub: 'contact card' },
  dog: { anchor: [DOG_HEAD[0], DOG_HEAD[1] - 14], dx: -34, dy: -34, title: 'shh…', sub: 'he’s dreaming', side: 'left' },
  neuro: { anchor: NEURO_ANCHOR as [number, number], dx: -70, dy: -62, title: 'neuromancer', sub: 'sky: dead channel' },
  d20: { anchor: [DIE_CENTER[0] - 11, DIE_CENTER[1] - 3], dx: -58, dy: -32, title: 'roll it', sub: 'd20' },
}

const HINTS: Record<HotId, [number, number]> = {
  monitor: at(MON.x + MON.w / 2, MON.y + MON.d, MON.z + MON.h / 2) as [number, number],
  cv: at(CV_BOOK.x + CV_BOOK.w, CV_BOOK.y + CV_BOOK.d / 2, CV_BOOK.z + CV_BOOK.h / 2) as [number, number],
  mail: at(ENVELOPE.x + ENVELOPE.w / 2, ENVELOPE.y, ENVELOPE.z + ENVELOPE.h / 2) as [number, number],
  dog: DOG_HEAD as [number, number],
  d20: DIE_CENTER as [number, number],
}
/** Where a nat 20 or a 1 gets its note: left of the bookcase, in the open. */
const DIE_NOTE: [number, number] = [DIE_CENTER[0] - 30, DIE_CENTER[1] - 14]

type DieState = { value: number; roll: number; note: 'nat' | 'fail' | null }

const FLOOR_SHADOW = (() => {
  const z = -ROOM.floor - 0.35
  const g = 0.5
  return pts([at(-ROOM.wall - g, -ROOM.wall - g, z), at(ROOM.w + g, -ROOM.wall - g, z), at(ROOM.w + g, ROOM.d + g, z), at(-ROOM.wall - g, ROOM.d + g, z)])
})()

/** Measures CSS px per viewBox px, so text can keep a legible floor on phones. */
function useScale(ref: React.RefObject<SVGSVGElement>) {
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const svg = ref.current
    if (!svg || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      const w = svg.clientWidth
      const h = svg.clientHeight
      if (w > 0 && h > 0) setScale(Math.min(w / VIEW.w, h / VIEW.h))
    })
    observer.observe(svg)
    return () => observer.disconnect()
  }, [ref])
  return scale
}

/** The developer's workshop at night: a lamp-lit isometric room whose objects are the hero's links. */
/** What the hero can do, so the room's objects can act like the hero's buttons. */
export interface HeroActions {
  viewWork: () => void
  getInTouch: () => void
  cvHref: string
}

/** The room sits beside the hero text in the default layout and under it in widescreen. */
export interface WorkshopProps {
  variant: 'default' | 'widescreen'
  actions: HeroActions
}

export default function WorkshopStage({ variant, actions }: WorkshopProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const { loop, running, reduced } = useStageLoop(rootRef)
  const time = useLocalTime()
  const scale = useScale(svgRef)
  const [hot, setHot] = useState<HotId | null>(null)
  const [peek, setPeek] = useState<PeekId | null>(null)
  const [awake, setAwake] = useState(false)
  const [die, setDie] = useState<DieState>({ value: 20, roll: 0, note: null })
  const [said, setSaid] = useState('')

  const look = time ? LOOKS[time.phase] : null
  // Before mount the room is drawn at night: the lamp is the scene's anchor either way.
  const base = look ?? LOOKS.night
  const lamp = base.lamp

  // Pointer parallax: window-wide, so the room leans toward the cursor wherever it is.
  const target = useRef({ x: 0, y: 0 })
  useEffect(() => {
    if (reduced) return
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      const r = rootRef.current?.getBoundingClientRect()
      if (!r) return
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      target.current.x = Math.max(-1, Math.min(1, (e.clientX - cx) / (window.innerWidth / 2)))
      target.current.y = Math.max(-1, Math.min(1, (e.clientY - cy) / (window.innerHeight / 2)))
    }
    const onLeave = () => {
      target.current.x = 0
      target.current.y = 0
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    }
  }, [reduced])

  const lastT = useRef<number | null>(null)
  const shown = useRef({ x: 0, y: 0 })
  const frame = useCallback(
    (t: number) => {
      const dt = lastT.current === null ? 16 : Math.min(64, Math.max(0, t - lastT.current))
      lastT.current = t
      const p = loop.parallax
      const k = 1 - Math.exp(-dt / 260)
      p.x += (target.current.x - p.x) * k
      p.y += (target.current.y - p.y) * k
      // The whole drawing moves as a composited layer; only the sky inside the window shifts against it.
      const tx = p.x * 7
      const ty = p.y * 4
      if (Math.abs(tx - shown.current.x) > 0.02 || Math.abs(ty - shown.current.y) > 0.02) {
        shown.current = { x: tx, y: ty }
        if (svgRef.current) svgRef.current.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`
      }
    },
    [loop],
  )

  const wake = useCallback(() => {
    setAwake(true)
  }, [])
  useEffect(() => {
    if (!awake) return
    const id = window.setTimeout(() => setAwake(false), 2600)
    return () => window.clearTimeout(id)
  }, [awake])

  const rollDie = useCallback(() => {
    const value = 1 + Math.floor(Math.random() * 20)
    setDie((d) => ({ value, roll: d.roll + 1, note: value === 20 ? 'nat' : value === 1 ? 'fail' : null }))
    setSaid(value === 20 ? 'Rolled 20, a natural 20!' : value === 1 ? 'Rolled 1, a critical fail.' : `Rolled ${value}`)
  }, [])
  useEffect(() => {
    if (!die.note) return
    const id = window.setTimeout(() => setDie((d) => ({ ...d, note: null })), 3200)
    return () => window.clearTimeout(id)
  }, [die.note, die.roll])

  const compact = scale < COMPACT
  const txt = (size: number, minPx = MIN_PX) => Math.max(size, minPx / scale)
  const titleSize = txt(21, HAND_MIN_PX)
  const subSize = txt(8.5)
  const hintR = txt(2.6, 3.5)
  const hover = (id: string | null) => setHot(id as HotId | null)

  const wide = variant === 'widescreen'
  return (
    <div ref={rootRef} className={`${styles.stage} ${running ? '' : styles.paused} ${wide ? 'absolute inset-0' : 'relative w-full'} select-none`}>
      <LoopContext.Provider value={loop}>
        <FrameDriver fn={frame} />
        <svg
          ref={svgRef}
          viewBox={`${VIEW.x.toFixed(1)} ${VIEW.y.toFixed(1)} ${VIEW.w.toFixed(1)} ${VIEW.h.toFixed(1)}`}
          preserveAspectRatio={wide ? 'xMaxYMid meet' : 'xMidYMid meet'}
          className={`${styles.svg} block overflow-visible ${wide ? 'h-full w-full' : 'h-auto w-full'}`}
          role="group"
          aria-label="Illustration: my room, isometric: a walnut desk with an ultrawide monitor showing this site and code, a laptop, a wide white PC with an orange fan glowing through its frosted side, a homelab rack with blinking lights, two pegboards of game gear, a German Shepherd asleep in his bed, a wooden bookcase, dumbbells, and a window with a zebra blind showing the sky at your local time. The monitor, the CV book and the envelope are links; the d20 rolls and the dog wakes up when pressed."
        >
          <Defs />
          <polygon points={FLOOR_SHADOW} fill={INK} opacity={0.7} filter="url(#ws-big)" />
          <g>
            <Shell look={base} lamp={lamp} />
            <Window look={look} phase={time?.phase ?? null} />
            <Pegboards />
            <WallClock offsetMs={time ? time.offsetMs : null} />
            <Rug />
            <Cable />

            <Bookshelf
              onPeek={setPeek}
              d20={
                <Hot id="d20" label={die.roll ? `Roll the d20 again (showing ${die.value})` : 'Roll the d20'} onActivate={rollDie} box={BOX.d20} hint={HINTS.d20} hintR={hintR} active={hot === 'd20'} onHover={hover} move="none">
                  <Die value={die.value} roll={die.roll} nat={die.note === 'nat'} reduced={reduced} />
                </Hot>
              }
              cv={
                <Hot id="cv" label="Résumé (opens the PDF in a new tab)" href={actions.cvHref} box={BOX.cv} hint={HINTS.cv} hintR={hintR} active={hot === 'cv'} onHover={hover} move="out">
                  <CvBook />
                </Hot>
              }
            />
            <Desk lamp={lamp} />
            <LampBack />
            <Hot id="monitor" label="View my work" onActivate={actions.viewWork} box={BOX.monitor} hint={HINTS.monitor} hintR={hintR} active={hot === 'monitor'} onHover={hover}>
              <ScreenGlow lamp={lamp} />
              <Monitor />
            </Hot>
            <Laptop />
            <DeskPC />
            <LetterTray>
              <Hot id="mail" label="Get in touch" onActivate={actions.getInTouch} box={BOX.mail} hint={HINTS.mail} hintR={hintR} active={hot === 'mail'} onHover={hover}>
                <Envelope />
              </Hot>
            </LetterTray>
            <Mug />
            <LampHead lamp={lamp} />
            <Rack />
            <Dumbbells />
            <Hot id="dog" label={awake ? 'The dog is awake' : 'Wake the dog'} onActivate={wake} box={BOX.dog} hint={HINTS.dog} hintR={hintR} active={hot === 'dog'} onHover={hover}>
              <Dog awake={awake} hovered={hot === 'dog'} />
            </Hot>
            <Chair />
            <FigCaption label={time?.label ?? null} size={txt(9, 8.5)} compact={compact} />

            {(Object.keys(CALLOUTS) as Array<HotId | PeekId>).map((id) => (
              <Callout
                key={id}
                {...CALLOUTS[id]}
                show={(hot === id || peek === id) && !(id === 'dog' && awake) && !(id === 'd20' && die.note)}
                titleSize={titleSize}
                subSize={subSize}
                compact={compact}
              />
            ))}
            {die.note && (
              <text
                key={die.roll}
                x={DIE_NOTE[0]}
                y={DIE_NOTE[1]}
                textAnchor="end"
                fontSize={titleSize}
                fontWeight={700}
                fill={die.note === 'nat' ? HAND : TONES.coral}
                stroke="#0a192f"
                strokeWidth={4}
                strokeOpacity={0.85}
                strokeLinejoin="round"
                className={styles.pop}
                style={{ fontFamily: 'var(--font-hand), "Caveat", cursive', paintOrder: 'stroke', animationDelay: reduced ? undefined : '0.6s', animationDuration: '2.6s' }}
                aria-hidden="true"
              >
                {die.note === 'nat' ? 'nat 20!' : 'crit fail…'}
              </text>
            )}
          </g>
        </svg>
        <p className="sr-only" aria-live="polite">
          {said}
        </p>
      </LoopContext.Provider>
    </div>
  )
}

function FrameDriver({ fn }: { fn: (t: number) => void }) {
  useFrame(fn)
  return null
}

/** The screen's glow on the wall behind it and on the desk in front. */
function ScreenGlow({ lamp }: { lamp: number }) {
  const [cx, cy] = at(MON.x + MON.w / 2, MON.y + 0.9, DESK.top)
  return <ellipse cx={cx} cy={cy} rx={50} ry={16} fill={TONES.amber} opacity={0.1 + 0.1 * lamp} filter="url(#ws-glow)" />
}

function Defs() {
  const deskTop = pts([at(DESK.x, DESK.y, DESK.top), at(DESK.x + DESK.w, DESK.y, DESK.top), at(DESK.x + DESK.w, DESK.y + DESK.d, DESK.top), at(DESK.x, DESK.y + DESK.d, DESK.top)])
  const [vx, vy] = at(6.4, 1.2, 1.6)
  const [fx, fy] = at(6.1, 2.6, 0)
  return (
    <defs>
      <filter id="ws-soft" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="3.5" />
      </filter>
      <filter id="ws-glow" x="-100%" y="-100%" width="300%" height="300%">
        <feGaussianBlur stdDeviation="4.5" />
      </filter>
      <filter id="ws-led" x="-150%" y="-150%" width="400%" height="400%">
        <feGaussianBlur stdDeviation="1.4" />
      </filter>
      <filter id="ws-big" x="-50%" y="-200%" width="200%" height="500%">
        <feGaussianBlur stdDeviation="16" />
      </filter>
      <clipPath id="ws-screen">
        <rect width={SCREEN.w} height={SCREEN.h} />
      </clipPath>
      <clipPath id="ws-window">
        <rect width={(WIN.x1 - WIN.x0) * U} height={(WIN.z1 - WIN.z0) * U} />
      </clipPath>
      <clipPath id="ws-wall-r">
        <rect width={ROOM.w * U} height={ROOM.h * U} />
      </clipPath>
      <clipPath id="ws-desk-top">
        <polygon points={deskTop} />
      </clipPath>
      <radialGradient id="ws-marble" cx="35%" cy="30%" r="70%">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.35" stopColor={shade(TONES.teal, 0.2)} />
        <stop offset="1" stopColor={shade(TONES.teal, -0.35)} />
      </radialGradient>
      <radialGradient id="ws-warm">
        <stop offset="0" stopColor={TONES.amber} stopOpacity={0.3} />
        <stop offset="0.5" stopColor={TONES.amber} stopOpacity={0.1} />
        <stop offset="1" stopColor={TONES.amber} stopOpacity={0} />
      </radialGradient>
      <radialGradient id="ws-pool">
        <stop offset="0" stopColor={HAND} stopOpacity={0.6} />
        <stop offset="0.45" stopColor={TONES.amber} stopOpacity={0.25} />
        <stop offset="1" stopColor={TONES.amber} stopOpacity={0} />
      </radialGradient>
      <radialGradient id="ws-floor-warm" gradientUnits="userSpaceOnUse" cx={fx} cy={fy} r={170} gradientTransform={`translate(${fx} ${fy}) scale(1 0.58) translate(${-fx} ${-fy})`}>
        <stop offset="0" stopColor={TONES.amber} stopOpacity={0.16} />
        <stop offset="1" stopColor={TONES.amber} stopOpacity={0} />
      </radialGradient>
      <radialGradient id="ws-vignette" gradientUnits="userSpaceOnUse" cx={vx} cy={vy} r={430}>
        <stop offset="0" stopColor={INK} stopOpacity={0} />
        <stop offset="0.35" stopColor={INK} stopOpacity={0.05} />
        <stop offset="1" stopColor={INK} stopOpacity={0.6} />
      </radialGradient>
      <radialGradient id="ws-screen-glow" cx="0.5" cy="0.55" r="0.75">
        <stop offset="0" stopColor={TONES.amber} stopOpacity={0.1} />
        <stop offset="1" stopColor={TONES.amber} stopOpacity={0} />
      </radialGradient>
      <pattern id="ws-mesh" width={1.7} height={1.7} patternUnits="userSpaceOnUse">
        <circle cx={0.85} cy={0.85} r={0.42} fill="#7d879e" opacity={0.55} />
      </pattern>
      <radialGradient id="ws-pc-bloom">
        <stop offset="0" stopColor="#ff8a3d" stopOpacity={0.55} />
        <stop offset="0.6" stopColor="#ff8a3d" stopOpacity={0.15} />
        <stop offset="1" stopColor="#ff8a3d" stopOpacity={0} />
      </radialGradient>
      <linearGradient id="ws-holo" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#7af5ff" />
        <stop offset="0.5" stopColor="#c9a8ff" />
        <stop offset="1" stopColor="#ff8fd8" />
      </linearGradient>
      {SKIES.map((phase) => (
        <linearGradient key={phase} id={`ws-sky-${phase}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={LOOKS[phase].sky[0]} />
          <stop offset="0.55" stopColor={LOOKS[phase].sky[1]} />
          <stop offset="1" stopColor={LOOKS[phase].sky[2]} />
        </linearGradient>
      ))}
    </defs>
  )
}

