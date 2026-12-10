# Case scenes

Each case in `constants/cases.ts` has an isometric diorama that loops forever.
This file tells you how to build one. Read it together with the reference
scene `scenes/nucash-search.tsx`.

## File layout

```
components/v2/cases/
  company-cases.tsx    Pills, the selected scene, and the story. Do not edit for a new scene.
  registry.ts          SceneKey -> component. Register your scene here.
  scene-props.ts       SceneProps = { study: CaseStudy }
  timeline.ts          defineTimeline, frameAt, Frame
  motion.ts            clamp, lerp, ramp, easeInOut, easeOut, stagger, pointAlong
  use-scene-loop.ts    useSceneLoop(timeline, stillStep)
  iso/
    projection.ts      Vec2, Vec3, plateOrigin, ellipseRadii
    palette.ts         TONES, INK, HAND, ICE, MUTED, shade, faces
    scene.tsx          IsoScene (the frame), useIso()
    shapes.tsx         IsoBox, IsoSlab, IsoCylinder, IsoQuad, Shadow, Plate
    track.tsx          Track, Marble, MarbleOnTrack, alongRoute, Route
    callout.tsx        Callout, HandNote, MonoLabel
  scenes/
    <scene-key>.tsx    One file per scene, named after its SceneKey.
    pending-scene.tsx  Placeholder for scenes not built yet.
```

## Build a scene

1. Create `scenes/<scene-key>.tsx`, for example `scenes/sasi-alerts.tsx`.
2. In `registry.ts`, import it and replace `PendingScene` on its key.
3. Run `npx tsc --noEmit -p .` and look at it in the browser (Experience, then the company, then the pill).

Skeleton:

```tsx
import { easeInOut, ramp } from '../motion'
import { Callout } from '../iso/callout'
import { TONES } from '../iso/palette'
import { Vec2, plateOrigin } from '../iso/projection'
import IsoScene from '../iso/scene'
import { IsoBox, Plate, Shadow } from '../iso/shapes'
import { MarbleOnTrack, Route, Track } from '../iso/track'
import { defineTimeline } from '../timeline'
import { SceneProps } from '../scene-props'
import { useSceneLoop } from '../use-scene-loop'

const TIMELINE = defineTimeline([
  { id: 'before', caption: 'What the system did before.', ms: 3000 },
  { id: 'change', caption: 'The change.', ms: 3000 },
  { id: 'after', caption: 'What it does now.', ms: 4000 },
  { id: 'reset', caption: 'Rewind.', ms: 1200 },
] as const)

const SIZE: Vec2 = [640, 440]
const UNIT = 26
const PLATE_SIZE = { w: 12, d: 7 }
const ORIGIN = plateOrigin(SIZE[0], PLATE_SIZE, UNIT, 120)
const SERVER = { x: 4, y: 2, w: 2, d: 2, h: 2.4 }
const ROUTE: Route = [[1, 3], [4, 3]]

export default function ExampleScene({ study }: SceneProps) {
  const { ref, frame } = useSceneLoop(TIMELINE, 'after')
  const p = easeInOut(frame.at('change'))
  return (
    <IsoScene study={study} frame={frame} loopRef={ref} size={SIZE} unit={UNIT} origin={ORIGIN}>
      <Plate {...PLATE_SIZE} caption="SHORT TITLE" />
      <Shadow {...SERVER} />
      <Track route={ROUTE} />
      <MarbleOnTrack route={ROUTE} p={p} tone="teal" />
      <IsoBox {...SERVER} color={TONES.amber} />
      <Callout anchor={[5, 2, SERVER.h]} dx={30} dy={-40} title="server" sub="what it is" opacity={ramp(p, 0.5, 1)} />
    </IsoScene>
  )
}
```

## Coordinates

- World units: x runs down-right on screen, y runs down-left, z runs up.
  The plate covers x in `[0, w]`, y in `[0, d]`, and its top is z = 0.
- One world unit is `UNIT` viewBox px. Use 24 to 30.
- The viewBox is always 640 wide. Pick the height (about 400 to 460) so
  nothing clips. `plateOrigin(640, plate, UNIT, top)` centres the plate
  horizontally with its back corner `top` px down. Leave `top` large enough
  for the tallest object and the callouts above it.
- Visible faces of a box: top, left (the +y face) and right (the +x face).
  Draw screens or labels on them with `IsoQuad face="top" | "left" | "right"`.
- Draw order is painter's order. Draw back to front: smaller x + y first.
  Draw marbles that pass through or under an object before that object.
  Typical order: `Plate`, every `Shadow`, `Track`s, marbles at ground level,
  objects back to front, things in the air, then callouts and readouts last.

## Timing

- A scene is a timeline of named steps (`defineTimeline`). Everything drawn
  must be a pure function of `frame`. Keep no timers, refs or state in a scene.
- `frame.at('step')` is 0 before the step, 1 after it, and its progress in
  between. Shape it with `ramp(p, a, b)`, `easeInOut`, `easeOut` and `stagger`.
  `frame.step.id` is the current step and `frame.elapsed` is ms into the loop.
- The loop lasts 12 to 18 s in total. Use about 4 to 8 steps of 1 to 4 s.
- The loop restarts at 0 with no cut, so the last step (call it `reset`)
  must return every value to its value at elapsed 0. Fade or sink things
  back; do not snap.
- Every caption is one short plain sentence. It shows under the scene as
  `n/N caption`.
- `useSceneLoop(TIMELINE, still)`: `still` names the step whose end is the
  composed "after" picture. Reduced-motion users see only that frame, so make
  sure the end of that step shows the whole result.
- Declare the timeline and all geometry at module level, never inside the
  component.
- For motion that is not a scripted sequence (queues, load, many marbles),
  precompute a deterministic simulation at module load and index it by
  `frame.elapsed`. See `scenes/sasi-webhooks.tsx`.

## Kit reference

`IsoScene` props: `study`, `frame`, `loopRef` (the `ref` from
`useSceneLoop`), `size`, `unit`, `origin`, `children`. It renders the SVG with
`role="img"` and `study.diagramLabel`, the shared defs, and the caption.

`useIso()` inside any child returns the projector:
`at(x, y, z) -> [sx, sy]`, `points(list)`, `path(list)`, `unit`, `figure`,
`text(size, minPx?)`, `compact`, `id(name)`, `ref(name)`.
Use `iso.id('name')` for a def you declare yourself (such as an animated
filter) and `iso.ref('name')` to reference it. Built-in defs: `ref('soft')`,
`ref('glow')`, `ref('marble-<tone>')`.

| Component | Props | Draws |
| --- | --- | --- |
| `IsoBox` | `x y z? w d h color opacity?` | Solid block, three-tone, outlined |
| `IsoSlab` | box props + `grooves?` | Box with scored lines on its front faces |
| `IsoCylinder` | `x y` (base centre) `z? r h color opacity?` | Upright cylinder |
| `IsoQuad` | `face` + rect on that plane + SVG polygon props | Flat rectangle on a face plane |
| `Shadow` | box geometry + `length? opacity?` | Soft long shadow on z = 0. Draw it before objects |
| `Plate` | `w d thickness? caption` | Ground plate, grid, shadow, and `FIG. n · CAPTION` on its edge |
| `Track` | `route z? opacity?` | Recessed groove along a `Route` of `[x, y]` points |
| `MarbleOnTrack` | `route p tone trail? z? opacity?` | Marble at fraction `p` of the route, with a trail |
| `Marble` | `at tone trail? r? opacity?` | Marble at any world point, for example an arc in the air |
| `Callout` | `anchor dx dy title sub? ink? opacity?` | Handwritten label with an elbowed leader line |
| `HandNote` | `x y size color? anchor? opacity? children` | Free handwritten text in viewBox px, such as a live number |
| `MonoLabel` | `x y size? color? anchor? opacity? children` | Small uppercase mono text |

`alongRoute(route, p, z?)` returns a world point along a route.

## Palette

| Token | Hex | Use |
| --- | --- | --- |
| `TONES.amber` | `#fcd34d` | The one hero object of the scene. Use it for nothing else |
| `TONES.teal` | `#64ffda` | Success, fast paths, results |
| `TONES.coral` | `#ff8a7a` | The old or slow way, load, cost |
| `TONES.lavender` | `#a5b4fc` | Services, structure |
| `TONES.sky` | `#7dd3fc` | Clients, inputs, events |
| `TONES.slate` | `#5b7399` | Neutral equipment |
| `INK` | `#020c1b` | Outlines and shadows |
| `HAND` | `#fde68a` | Callout ink (`ink="amber"`, the default) |
| `ICE` | `#d6e4ff` | Secondary callout ink (`ink="ice"`) |
| `MUTED` | `#8892b0` | Mono sub-labels |

`faces(color)` returns the three face tones and outline; `shade(hex, amt)`
lightens (amt > 0) or darkens (amt < 0). Marble tones are the `TONES` keys.

## Text and phones

- Callout titles are Caveat at 21 viewBox px; sub-labels are mono at 8.5.
  `iso.text` raises any size so it never renders under 11 CSS px (14 for
  handwriting). On phones the scene is about 350 px wide, so text grows.
- On phones `iso.compact` is true and `Callout` hides `sub`. Do not put
  information only in a sub-label.
- Keep titles to one to three words and sub-labels under about 24 characters.
- Place callouts in empty space with `dx`/`dy`. Labels extend right of the
  elbow when `dx >= 0`, left otherwise. Check that nothing clips at 1500x900
  and at 390x844.

## Content rules

- Use only the facts in the case's entry in `constants/cases.ts`. Invent no
  numbers, vendors or names.
- A number may appear in the scene only if it is in that entry.
- `diagramLabel` in `constants/cases.ts` describes the scene for screen
  readers. Update it if your scene shows something different.

## Check before you commit

```
npx tsc --noEmit -p .
npx eslint --ext .ts,.tsx components pages constants types
```

Then watch the scene loop twice at 1500x900 and 390x844 with no console
errors and no horizontal scroll, and check the reduced-motion frame.
