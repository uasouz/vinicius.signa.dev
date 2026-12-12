import { useEffect, useState } from 'react'

export type Phase = 'night' | 'dawn' | 'day' | 'dusk'

export function phaseAt(hour: number): Phase {
  if (hour >= 5.5 && hour < 7.5) return 'dawn'
  if (hour >= 7.5 && hour < 17.5) return 'day'
  if (hour >= 17.5 && hour < 20) return 'dusk'
  return 'night'
}

/** Everything in the room that depends on the time of day. */
export interface Look {
  /** Sky gradient, top to horizon. */
  sky: readonly [string, string, string]
  far: string
  near: string
  /** Opacity of lit windows in the skyline. */
  lit: number
  stars: number
  moon: number
  /** Sun disc: colour and height as a fraction of the window from the top, or null. */
  sun: { color: string; y: number } | null
  cloud: number
  /** Desk lamp strength, 0..1. */
  lamp: number
  /** How deep the room's corners fall into shadow, 0..1. */
  shade: number
  wallR: string
  wallL: string
  floor: string
  /** Light the window throws on the floor. */
  spill: string
  spillOpacity: number
}

export const LOOKS: Record<Phase, Look> = {
  night: {
    sky: ['#050d22', '#0c1d42', '#1a3060'],
    far: '#14284f',
    near: '#08142b',
    lit: 0.9,
    stars: 1,
    moon: 1,
    sun: null,
    cloud: 0,
    lamp: 1,
    shade: 1,
    wallR: '#162b50',
    wallL: '#10213f',
    floor: '#1a3058',
    spill: '#a5b4fc',
    spillOpacity: 0.07,
  },
  dawn: {
    sky: ['#2b3d78', '#ff8a7a', '#fde68a'],
    far: '#4a4778',
    near: '#211f47',
    lit: 0.35,
    stars: 0.25,
    moon: 0,
    sun: { color: '#fde68a', y: 0.6 },
    cloud: 0.55,
    lamp: 0.6,
    shade: 0.75,
    wallR: '#1d3256',
    wallL: '#152643',
    floor: '#203760',
    spill: '#ff8a7a',
    spillOpacity: 0.12,
  },
  day: {
    sky: ['#4fa8e3', '#8ccff5', '#d3efff'],
    far: '#86afd6',
    near: '#5a83b3',
    lit: 0,
    stars: 0,
    moon: 0,
    sun: null,
    cloud: 1,
    lamp: 0.3,
    shade: 0.35,
    wallR: '#244373',
    wallL: '#1b345f',
    floor: '#284774',
    spill: '#e6f4ff',
    spillOpacity: 0.13,
  },
  dusk: {
    sky: ['#121f4a', '#6a4c8c', '#ff8a7a'],
    far: '#3b3468',
    near: '#150f33',
    lit: 0.75,
    stars: 0.55,
    moon: 0,
    sun: { color: '#ffb38a', y: 0.66 },
    cloud: 0,
    lamp: 0.85,
    shade: 0.9,
    wallR: '#192d52',
    wallL: '#12233f',
    floor: '#1c335a',
    spill: '#ff8a7a',
    spillOpacity: 0.1,
  },
}

export interface LocalTime {
  phase: Phase
  /** Added to Date.now() so `?hour=` can preview another time of day. */
  offsetMs: number
  /** "23:41" */
  label: string
}

function readForcedHour(): number | null {
  const raw = new URLSearchParams(window.location.search).get('hour')
  if (raw === null || raw.trim() === '') return null
  const n = Number(raw)
  return Number.isFinite(n) ? ((n % 24) + 24) % 24 : null
}

/**
 * The visitor's local time of day. It is null on the server and on the first
 * client render (so hydration matches), then set after mount and refreshed
 * every 20 s. `?hour=6.5` previews another time.
 */
export function useLocalTime(): LocalTime | null {
  const [state, setState] = useState<LocalTime | null>(null)
  useEffect(() => {
    const forced = readForcedHour()
    const now = new Date()
    const hourNow = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600
    const offsetMs = forced === null ? 0 : (forced - hourNow) * 3_600_000
    const update = () => {
      const d = new Date(Date.now() + offsetMs)
      const phase = phaseAt(d.getHours() + d.getMinutes() / 60)
      const label = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
      setState((prev) => (prev && prev.phase === phase && prev.label === label ? prev : { phase, offsetMs, label }))
    }
    update()
    const id = window.setInterval(update, 20_000)
    return () => window.clearInterval(id)
  }, [])
  return state
}
