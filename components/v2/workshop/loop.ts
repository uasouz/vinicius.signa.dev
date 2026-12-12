import { RefObject, createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'

/** `t` is ms of animation time (it stops while paused); `now` is the wall clock. */
export type FrameFn = (t: number, now: number) => void

interface Loop {
  add: (fn: FrameFn) => () => void
  /** Eased pointer offset over the stage, -1..1 on each axis. Layers read it to move against the room. */
  parallax: { x: number; y: number }
}

/** Animation time of the composed still frame, also the first frame before the loop starts. */
export const STILL_T = 9_400

/** Longest tick accepted, so a throttled tab does not jump ahead. */
const MAX_TICK_MS = 100

export const LoopContext = createContext<Loop>({ add: () => () => undefined, parallax: { x: 0, y: 0 } })

export const useParallax = () => useContext(LoopContext).parallax

/**
 * Runs `fn` on every frame of the stage's single rAF clock. `fn` should write to
 * refs (attributes, transforms) rather than set React state. It also runs once
 * on mount, with the still frame's time, so the first paint is composed.
 */
export function useFrame(fn: FrameFn) {
  const loop = useContext(LoopContext)
  const ref = useRef(fn)
  useEffect(() => {
    ref.current = fn
  })
  useEffect(() => loop.add((t, now) => ref.current(t, now)), [loop])
}

export function usePrefersReducedMotion() {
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

function usePageVisible() {
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const onChange = () => setVisible(document.visibilityState !== 'hidden')
    onChange()
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [])
  return visible
}

/**
 * The stage's one animation clock. It runs only while the stage is on screen and
 * the tab is visible. Under reduced motion it never runs: subscribers get the
 * still frame, refreshed every 20 s so the wall clock stays right.
 */
export function useStageLoop(rootRef: RefObject<HTMLElement>) {
  const reduced = usePrefersReducedMotion()
  const onScreen = useOnScreen(rootRef)
  const pageVisible = usePageVisible()
  const [subs] = useState(() => new Set<FrameFn>())
  const time = useRef(STILL_T)
  const running = onScreen && pageVisible && !reduced

  const loop = useMemo<Loop>(
    () => ({
      parallax: { x: 0, y: 0 },
      add(fn) {
        subs.add(fn)
        fn(time.current, Date.now())
        return () => {
          subs.delete(fn)
        }
      },
    }),
    [subs],
  )

  useEffect(() => {
    if (!running) return
    let raf = 0
    let last: number | null = null
    const tick = (now: number) => {
      time.current += last === null ? 0 : Math.min(now - last, MAX_TICK_MS)
      last = now
      const wall = Date.now()
      subs.forEach((fn) => fn(time.current, wall))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [running, subs])

  useEffect(() => {
    if (!reduced) return
    time.current = STILL_T
    const still = () => subs.forEach((fn) => fn(STILL_T, Date.now()))
    still()
    const id = window.setInterval(still, 20_000)
    return () => window.clearInterval(id)
  }, [reduced, subs])

  return { loop, running, reduced }
}
