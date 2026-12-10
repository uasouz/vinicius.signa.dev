import { RefObject, useEffect, useRef, useState } from 'react'
import { Frame, Timeline, frameAt } from './timeline'

/** Longest tick we accept, so a throttled tab or a pause does not jump the scene ahead. */
const MAX_TICK_MS = 100

export interface SceneLoop<Id extends string> {
  ref: RefObject<HTMLDivElement>
  frame: Frame<Id>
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

function useOnScreen(ref: RefObject<HTMLElement>) {
  const [onScreen, setOnScreen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      setOnScreen(true)
      return
    }
    const observer = new IntersectionObserver((entries) => setOnScreen(entries.some((entry) => entry.isIntersecting)))
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])
  return onScreen
}

/**
 * Plays a timeline forever: elapsed time wraps at `timeline.total`, so the last
 * step must hand back to the first. It pauses while the scene is off screen and
 * resumes where it stopped. Under prefers-reduced-motion it holds a single
 * frame: the end of the `still` step, which should be the composed "after" state.
 * Pass a module-level timeline, so its identity is stable across renders.
 */
export function useSceneLoop<Id extends string>(timeline: Timeline<Id>, still: Id): SceneLoop<Id> {
  const ref = useRef<HTMLDivElement>(null)
  const reducedMotion = usePrefersReducedMotion()
  const onScreen = useOnScreen(ref)
  // One millisecond inside the step, so the caption still names it.
  const stillAt = (timeline.steps.find((step) => step.id === still)?.end ?? 1) - 1
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    if (reducedMotion) {
      setElapsed(stillAt)
      return
    }
    if (!onScreen) return
    let raf = 0
    let last: number | null = null
    const tick = (now: number) => {
      const delta = last === null ? 0 : Math.min(now - last, MAX_TICK_MS)
      last = now
      setElapsed((e) => (e + delta) % timeline.total)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [onScreen, reducedMotion, timeline, stillAt])

  return { ref, frame: frameAt(timeline, elapsed) }
}
