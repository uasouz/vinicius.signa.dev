import { ReactNode, RefObject, createContext, useContext, useEffect, useId, useMemo, useRef, useState } from 'react'
import { figureNumber } from '../../../../constants/cases'
import { CaseStudy } from '../../../../types/case'
import { Frame } from '../timeline'
import { TONES, TONE_NAMES, shade } from './palette'
import { Projector, Vec2, makeProjector } from './projection'

/** Text never renders below this many CSS pixels, however small the scene is drawn. */
const MIN_TEXT_PX = 11
/** Below this many CSS px per viewBox unit the scene is compact: callouts drop their sub-labels. */
const COMPACT_PX_PER_UNIT = 0.75

export interface Iso extends Projector {
  /** The case's FIG. number. */
  figure: number
  /** A unique element id for a def the scene declares itself, such as a filter it animates. */
  id: (name: string) => string
  /** `url(#…)` for a def: the kit's 'soft' and 'glow' blurs, `marble-${tone}` gradients, or a name passed to `id`. */
  ref: (def: string) => string
  /** Font size in viewBox units: `size`, raised so it is never under `minPx` (default 11) CSS px on screen. */
  text: (size: number, minPx?: number) => number
  /** True when the scene is drawn small (phones). Secondary text should hide. */
  compact: boolean
}

const IsoContext = createContext<Iso | null>(null)

export function useIso(): Iso {
  const iso = useContext(IsoContext)
  if (!iso) throw new Error('useIso must be used inside <IsoScene>')
  return iso
}

interface IsoSceneProps<Id extends string> {
  study: CaseStudy
  frame: Frame<Id>
  /** From useSceneLoop: the loop pauses while this element is off screen. */
  loopRef: RefObject<HTMLDivElement>
  /** viewBox size. Every scene uses width 640. */
  size: Vec2
  unit: number
  origin: Vec2
  children: ReactNode
}

/** The frame every scene draws in: the SVG, its shared defs, and the step caption under it. */
export default function IsoScene<Id extends string>({ study, frame, loopRef, size, unit, origin, children }: IsoSceneProps<Id>) {
  const uid = useId().replace(/:/g, '')
  const svgRef = useRef<SVGSVGElement>(null)
  const [pxPerUnit, setPxPerUnit] = useState(1)
  const [width, height] = size

  useEffect(() => {
    const svg = svgRef.current
    if (!svg || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      if (svg.clientWidth > 0) setPxPerUnit(svg.clientWidth / width)
    })
    observer.observe(svg)
    return () => observer.disconnect()
  }, [width])

  const iso = useMemo<Iso>(
    () => ({
      ...makeProjector(unit, origin),
      figure: figureNumber(study),
      id: (name) => `${uid}-${name}`,
      ref: (def) => `url(#${uid}-${def})`,
      text: (fontSize, minPx = MIN_TEXT_PX) => Math.max(fontSize, minPx / pxPerUnit),
      compact: pxPerUnit < COMPACT_PX_PER_UNIT,
    }),
    [unit, origin, study, uid, pxPerUnit],
  )

  return (
    <div ref={loopRef} className="-mx-5 overflow-hidden border-y border-alt-border bg-alt-darker sm:mx-0 sm:rounded-lg sm:border">
      <svg
        ref={svgRef}
        role="img"
        aria-label={study.diagramLabel}
        viewBox={`0 0 ${width} ${height}`}
        className="block h-auto w-full"
        focusable="false"
      >
        <defs>
          <filter id={`${uid}-soft`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3.5" />
          </filter>
          <filter id={`${uid}-glow`} x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
          {TONE_NAMES.map((tone) => (
            <radialGradient key={tone} id={`${uid}-marble-${tone}`} cx="35%" cy="30%" r="70%">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="0.35" stopColor={shade(TONES[tone], 0.2)} />
              <stop offset="1" stopColor={shade(TONES[tone], -0.35)} />
            </radialGradient>
          ))}
        </defs>
        <IsoContext.Provider value={iso}>{children}</IsoContext.Provider>
      </svg>
      <p className="flex gap-2 border-t border-alt-border px-4 py-2.5 font-mono text-xs leading-5 text-alt-muted" aria-hidden="true">
        <span className="text-alt-accent">
          {frame.index + 1}/{frame.stepCount}
        </span>
        <span>{frame.step.caption}</span>
      </p>
    </div>
  )
}
