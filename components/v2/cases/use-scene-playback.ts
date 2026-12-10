import { RefObject, useCallback, useEffect, useRef, useState } from 'react'
import { Frame, Timeline, frameAt } from './timeline'

const VISIBLE_THRESHOLD = 0.35

export interface ScenePlayback<Id extends string> {
  ref: RefObject<HTMLDivElement>
  frame: Frame<Id>
  reducedMotion: boolean
  replay: () => void
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(query.matches)
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])
  return reduced
}

/**
 * Drives a scene's timeline. Starts once when 35% of the scene is on screen,
 * restarts cleanly on replay (the old animation frame is cancelled first),
 * and jumps straight to the last frame under prefers-reduced-motion.
 */
export function useScenePlayback<Id extends string>(timeline: Timeline<Id>): ScenePlayback<Id> {
  const ref = useRef<HTMLDivElement>(null)
  const reducedMotion = usePrefersReducedMotion()
  const [elapsed, setElapsed] = useState(0)
  const [armed, setArmed] = useState(false)
  const [run, setRun] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      setArmed(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setArmed(true)
          observer.disconnect()
        }
      },
      { threshold: VISIBLE_THRESHOLD },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (reducedMotion) {
      setElapsed(timeline.total)
      return
    }
    if (!armed) return
    let raf = 0
    let startedAt: number | null = null
    const tick = (now: number) => {
      if (startedAt === null) startedAt = now
      const next = Math.min(now - startedAt, timeline.total)
      setElapsed(next)
      if (next < timeline.total) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [armed, run, reducedMotion, timeline])

  const replay = useCallback(() => {
    setElapsed(0)
    setArmed(true)
    setRun((n) => n + 1)
  }, [])

  return { ref, frame: frameAt(timeline, elapsed), reducedMotion, replay }
}
