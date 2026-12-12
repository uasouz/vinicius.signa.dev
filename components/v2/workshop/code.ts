import { HAND, ICE, TONES } from '../cases/iso/palette'
import { seeded } from './geometry'

/** The code half of the ultrawide monitor, drawn as token bars in panel-local px. */

export const SCREEN = { w: 44, h: 46 }
export const LINE_H = 5.4
export const ROWS = 8
export const TOP = 3.2
export const GUTTER = 6.5
export const TOKEN_H = 2.3
const INDENT = 3.5
const MAX_X = SCREEN.w - 3

/** Typing speed in px of tokens per second, and the pause after each line. */
const SPEED = 34
const LINE_PAUSE = 260

const C = {
  key: TONES.amber,
  name: ICE,
  punct: '#5b7399',
  str: TONES.teal,
  type: TONES.lavender,
  comment: '#3d5178',
  call: HAND,
}

export interface Token {
  x: number
  w: number
  c: string
}

export interface Line {
  tokens: Token[]
  /** x where the last token ends; 0 for a blank line. */
  end: number
}

type Kind = keyof typeof C
/** Line shapes, as token kinds; the first number is the indent level. */
const SHAPES: Array<[number, Kind[]]> = [
  [0, ['comment']],
  [0, ['key', 'name', 'punct', 'type', 'punct']],
  [1, ['name', 'punct', 'call', 'punct', 'name', 'punct']],
  [1, ['key', 'name', 'punct', 'name']],
  [2, ['key', 'name', 'punct', 'str', 'punct']],
  [1, ['punct']],
  [1, ['name', 'punct', 'name', 'call', 'punct']],
  [1, ['key', 'name']],
  [0, ['punct']],
  [0, []],
  [0, ['key', 'name', 'punct', 'type', 'punct']],
  [1, ['key', 'name', 'key', 'call', 'punct']],
  [2, ['name', 'punct', 'str', 'punct']],
  [2, ['call', 'punct', 'name', 'punct']],
  [1, ['punct']],
  [1, ['key', 'type', 'punct', 'name', 'punct']],
  [0, ['punct']],
  [0, []],
  [0, ['comment']],
  [0, ['key', 'name', 'punct', 'type', 'punct']],
  [1, ['name', 'punct', 'call', 'punct', 'str', 'punct']],
  [1, ['key', 'name', 'punct', 'name']],
  [2, ['key', 'call', 'punct']],
  [1, ['punct']],
  [1, ['key', 'name']],
  [0, ['punct']],
  [0, []],
]

const WIDTH: Record<Kind, [number, number]> = {
  key: [3, 5.5],
  name: [3.5, 8.5],
  punct: [1, 1.8],
  type: [4, 7],
  str: [5, 10],
  comment: [16, 30],
  call: [4, 7.5],
}

export const LINES: Line[] = (() => {
  const rand = seeded(42)
  return SHAPES.map(([indent, kinds]) => {
    let x = GUTTER + indent * INDENT
    const tokens: Token[] = []
    for (const kind of kinds) {
      const [lo, hi] = WIDTH[kind]
      const w = Math.min(lo + rand() * (hi - lo), MAX_X - x)
      if (w < 1.2) break
      tokens.push({ x, w, c: C[kind] })
      x += w + (kind === 'punct' ? 0.8 : 1.3)
    }
    return { tokens, end: tokens.length ? tokens[tokens.length - 1].x + tokens[tokens.length - 1].w : 0 }
  })
})()

/** When each line starts typing, and the length of one full pass, in ms. */
const SCHEDULE = (() => {
  let t = 0
  const starts = LINES.map((line) => {
    const start = t
    t += line.end === 0 ? 180 : ((line.end - GUTTER) / SPEED) * 1000 + LINE_PAUSE
    return start
  })
  return { starts, total: t }
})()

export interface CodeState {
  /** Index of the line being typed, in the doubled list (N..2N-1). */
  line: number
  /** Typed width of that line, in px. */
  typed: number
  /** Scroll position in lines: the doubled list is shifted up by this many rows. */
  scroll: number
  /** True while keys are being pressed (the cursor stays solid). */
  typing: boolean
}

export function codeAt(t: number): CodeState {
  const n = LINES.length
  const local = ((t % SCHEDULE.total) + SCHEDULE.total) % SCHEDULE.total
  let i = n - 1
  while (i > 0 && SCHEDULE.starts[i] > local) i--
  const since = local - SCHEDULE.starts[i]
  const line = LINES[i]
  const typed = line.end === 0 ? 0 : Math.min(line.end, GUTTER + (since / 1000) * SPEED)
  const slide = Math.min(1, since / 220)
  const eased = 1 - Math.pow(1 - slide, 3)
  const doubled = i + n
  return { line: doubled, typed, scroll: doubled - 1 + eased - (ROWS - 1), typing: typed < line.end }
}
