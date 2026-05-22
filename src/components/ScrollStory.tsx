import { useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import './ScrollStory.css'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const TOTAL_FRAMES = 176
const FRAME_WIDTH = 1366
const FRAME_HEIGHT = 768
const FRAME_EXT = 'jpg'

const framePath = (i: number) =>
  `/frames/ezgif-frame-${String(i).padStart(3, '0')}.${FRAME_EXT}`

/**
 * Story timeline:
 *
 * Each chapter (`rest`) holds a single frame as background while the reader
 * reads its content. Between chapters (`transition`) the canvas animates
 * through the next range of frames.
 *
 * The whole thing maps onto normalized scroll progress 0 → 1 of the .story
 * container. Section heights below determine the actual scroll runway.
 */
type Phase =
  | { kind: 'rest'; from: number; to: number; frame: number; chapter: number }
  | {
      kind: 'transition'
      from: number
      to: number
      fromFrame: number
      toFrame: number
    }

const CHAPTERS = [
  { id: 1, restFrame: 18, label: 'I — Masthead' },
  { id: 2, restFrame: 55, label: 'II — Title' },
  { id: 3, restFrame: 92, label: 'III — Manifesto' },
  { id: 4, restFrame: 130, label: 'IV — Quotation' },
  { id: 5, restFrame: 165, label: 'V — Properties' },
] as const

// Compose phases — alternating rest/transition with even progress allocation.
const buildPhases = (): Phase[] => {
  // 5 rest zones + 4 transition zones = 9 phases
  // Weights: rest=3, transition=1.4 — give transitions a bit more runway
  // so the animation feels slower and smoother during scroll.
  const weights = [3, 1.4, 3, 1.4, 3, 1.4, 3, 1.4, 3]
  const total = weights.reduce((a, b) => a + b, 0)
  const phases: Phase[] = []
  let cursor = 0
  let chapterIdx = 0
  for (let i = 0; i < weights.length; i++) {
    const w = weights[i] / total
    const from = cursor
    const to = cursor + w
    if (i % 2 === 0) {
      phases.push({
        kind: 'rest',
        from,
        to,
        frame: CHAPTERS[chapterIdx].restFrame,
        chapter: chapterIdx,
      })
      chapterIdx++
    } else {
      const prev = CHAPTERS[chapterIdx - 1].restFrame
      const next = CHAPTERS[chapterIdx].restFrame
      phases.push({ kind: 'transition', from, to, fromFrame: prev, toFrame: next })
    }
    cursor = to
  }
  return phases
}

const PHASES = buildPhases()

// smoothstep — softer in/out than easeInOutQuad
const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

const frameAt = (progress: number): number => {
  for (const p of PHASES) {
    if (progress >= p.from && progress <= p.to) {
      if (p.kind === 'rest') return p.frame
      const t = (progress - p.from) / (p.to - p.from)
      const eased = smootherstep(t)
      return p.fromFrame + (p.toFrame - p.fromFrame) * eased
    }
  }
  return PHASES[PHASES.length - 1].kind === 'rest'
    ? (PHASES[PHASES.length - 1] as { frame: number }).frame
    : 0
}

const chapterIndexByFrame = (frame: number) =>
  CHAPTERS.findIndex((c) => c.restFrame === frame)

const chapterAt = (progress: number): number => {
  for (const p of PHASES) {
    if (progress >= p.from && progress <= p.to) {
      if (p.kind === 'rest') return p.chapter
      const t = (progress - p.from) / (p.to - p.from)
      const fromIdx = chapterIndexByFrame(p.fromFrame)
      const toIdx = chapterIndexByFrame(p.toFrame)
      return t < 0.5 ? fromIdx : toIdx
    }
  }
  return CHAPTERS.length - 1
}

// Opacity envelope for a section's text: full opacity during its rest zone,
// fades during the adjacent transitions.
const sectionOpacity = (progress: number, sectionIdx: number): number => {
  const restPhases = PHASES.filter(
    (p): p is Extract<Phase, { kind: 'rest' }> => p.kind === 'rest'
  )
  const rest = restPhases[sectionIdx]
  if (!rest) return 0

  // Wider fade window — text comes in earlier and lingers longer
  const FADE_IN = 0.05
  const FADE_OUT = 0.05

  if (progress < rest.from - FADE_IN) return 0
  if (progress > rest.to + FADE_OUT) return 0
  if (progress >= rest.from && progress <= rest.to) return 1

  // Use smoothstep so the fade itself eases rather than linear ramp
  if (progress < rest.from) {
    const t = (progress - (rest.from - FADE_IN)) / FADE_IN
    return smootherstep(Math.max(0, Math.min(1, t)))
  }
  const t = 1 - (progress - rest.to) / FADE_OUT
  return smootherstep(Math.max(0, Math.min(1, t)))
}

export function ScrollStory() {
  const containerRef = useRef<HTMLDivElement>(null)
  const stickyRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const panelRefs = [
    useRef<HTMLDivElement>(null),
    useRef<HTMLDivElement>(null),
    useRef<HTMLDivElement>(null),
    useRef<HTMLDivElement>(null),
    useRef<HTMLDivElement>(null),
  ]

  const frameNumRef = useRef<HTMLSpanElement>(null)
  const chapterLabelRef = useRef<HTMLSpanElement>(null)
  const progressBarRef = useRef<HTMLDivElement>(null)
  const percentRef = useRef<HTMLSpanElement>(null)

  const [loaded, setLoaded] = useState(0)
  const [failed, setFailed] = useState(false)

  useGSAP(
    () => {
      const canvas = canvasRef.current
      const container = containerRef.current
      const sticky = stickyRef.current
      if (!canvas || !container || !sticky) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      canvas.width = FRAME_WIDTH
      canvas.height = FRAME_HEIGHT

      const images: HTMLImageElement[] = []
      let loadedCount = 0
      let failedCount = 0

      for (let i = 0; i < TOTAL_FRAMES; i++) {
        const img = new Image()
        img.onload = () => {
          loadedCount++
          setLoaded(loadedCount)
          if (i === 0) render(0)
        }
        img.onerror = () => {
          failedCount++
          if (failedCount > TOTAL_FRAMES / 2) setFailed(true)
        }
        img.src = framePath(i + 1)
        images.push(img)
      }

      const render = (progress: number) => {
        const f = frameAt(progress)
        // Sub-frame index — fractional part is used to cross-fade
        // between adjacent frames so transitions look smooth instead
        // of stepped.
        const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, f))
        const lo = Math.floor(clamped)
        const hi = Math.min(TOTAL_FRAMES - 1, lo + 1)
        const blend = clamped - lo

        const imgA = images[lo]
        const imgB = images[hi]
        if (imgA && imgA.complete && imgA.naturalWidth > 0) {
          ctx.clearRect(0, 0, canvas.width, canvas.height)
          ctx.globalAlpha = 1
          ctx.drawImage(imgA, 0, 0, canvas.width, canvas.height)
          if (blend > 0 && imgB && imgB.complete && imgB.naturalWidth > 0) {
            ctx.globalAlpha = blend
            ctx.drawImage(imgB, 0, 0, canvas.width, canvas.height)
            ctx.globalAlpha = 1
          }
        }

        // Chrome shows the nearest frame (for the counter readout)
        const idx = blend < 0.5 ? lo : hi
        if (frameNumRef.current) {
          frameNumRef.current.textContent = String(idx + 1).padStart(3, '0')
        }
        if (chapterLabelRef.current) {
          const c = chapterAt(progress)
          chapterLabelRef.current.textContent = CHAPTERS[c].label
        }
        if (progressBarRef.current) {
          progressBarRef.current.style.transform = `scaleX(${progress})`
        }
        if (percentRef.current) {
          percentRef.current.textContent =
            String(Math.round(progress * 100)).padStart(2, '0') + '%'
        }
        // Update panel opacities
        panelRefs.forEach((ref, i) => {
          if (ref.current) {
            const op = sectionOpacity(progress, i)
            ref.current.style.opacity = String(op)
            ref.current.style.transform = `translateY(${(1 - op) * 30}px)`
            ref.current.style.pointerEvents = op > 0.5 ? 'auto' : 'none'
          }
        })
      }

      // Render immediately at progress 0
      requestAnimationFrame(() => render(0))

      ScrollTrigger.create({
        trigger: container,
        start: 'top top',
        end: 'bottom bottom',
        // Higher scrub = more cushion between actual scroll and rendered
        // progress. 1.2s of catch-up lag smooths the perceived motion
        // significantly without feeling laggy.
        scrub: 1.2,
        pin: sticky,
        anticipatePin: 1,
        onUpdate: (self) => render(self.progress),
      })
    },
    { scope: containerRef }
  )

  const progress = Math.round((loaded / TOTAL_FRAMES) * 100)

  return (
    <section id="issue" className="story" ref={containerRef}>
      {/* The sticky stage — pinned across the story container */}
      <div className="story__stage" ref={stickyRef}>
        {/* Background canvas */}
        <canvas ref={canvasRef} className="story__canvas" />

        {/* Atmospherics */}
        <div className="story__veil" aria-hidden />
        <div className="story__grain" aria-hidden />

        {/* Crop corners */}
        <div className="story__crop story__crop--tl" aria-hidden />
        <div className="story__crop story__crop--tr" aria-hidden />
        <div className="story__crop story__crop--bl" aria-hidden />
        <div className="story__crop story__crop--br" aria-hidden />

        {/* Top editorial chrome */}
        <header className="story__chrome story__chrome--top">
          <div className="story__chrome-cell">
            <span className="eyebrow">FOLIO · 01</span>
            <span className="story__chapter mono" ref={chapterLabelRef}>
              I — Masthead
            </span>
          </div>
          <div className="story__chrome-cell story__chrome-cell--center">
            <span className="story__divider" />
            <span className="eyebrow">A Slow Magazine</span>
            <span className="story__divider" />
          </div>
          <div className="story__chrome-cell story__chrome-cell--right">
            <span className="story__frame">
              <span className="mono story__frame-num" ref={frameNumRef}>
                001
              </span>
              <span className="mono story__frame-total">
                {' '}
                / {TOTAL_FRAMES}
              </span>
            </span>
            <span className="eyebrow">Plate №</span>
          </div>
        </header>

        {/* PANELS — overlaid editorial content, all absolutely positioned */}
        <div className="story__panels">
          {/* Panel 1 — Masthead */}
          <div className="story__panel story__panel--p1" ref={panelRefs[0]}>
            <div className="story__p1-stack">
              <span className="eyebrow">Volume I · Issue 01</span>
              <h1 className="story__brand">FOLIO</h1>
              <p className="story__brand-sub">
                A slow magazine, <em>published quarterly.</em>
              </p>
              <div className="story__p1-meta mono">
                <span>22.V.MMXXVI</span>
                <span className="story__dot">·</span>
                <span>EDITION 500</span>
                <span className="story__dot">·</span>
                <span>52.36° N</span>
              </div>
            </div>
          </div>

          {/* Panel 2 — Title */}
          <div className="story__panel story__panel--p2" ref={panelRefs[1]}>
            <span className="eyebrow story__p2-eyebrow">— Issue 01 presents —</span>
            <h2 className="story__title">
              <span className="story__title-l1">A Single</span>
              <span className="story__title-l2">
                <em>Revolution</em>
              </span>
            </h2>
            <p className="story__title-sub">
              <span className="story__title-tick">176</span> plates ·{' '}
              <span className="story__title-tick">7.33"</span> · the entire arc
            </p>
          </div>

          {/* Panel 3 — Manifesto */}
          <div className="story__panel story__panel--p3" ref={panelRefs[2]}>
            <div className="story__p3-card">
              <span className="eyebrow">§ On Slowness</span>
              <p className="story__lede">
                <span className="story__drop">T</span>he image has become a
                thing <em>glanced at.</em> We scroll past more pictures in a
                day than our grandparents saw in a year, and almost none of
                them stay.
              </p>
              <p className="story__lede-2">
                FOLIO refuses this economy. We publish <em>one subject</em> per
                issue — read only by the motion of the hand.
              </p>
            </div>
          </div>

          {/* Panel 4 — Pull quote */}
          <div className="story__panel story__panel--p4" ref={panelRefs[3]}>
            <blockquote className="story__quote">
              <span className="story__quote-mark" aria-hidden>
                ❝
              </span>
              <p className="story__quote-body">
                The object reveals itself
                <br />
                only at the pace
                <br />
                <em>you give it.</em>
              </p>
              <cite className="story__quote-cite">
                <span className="story__quote-rule" />
                <span className="eyebrow">Editor's Letter · No. 01</span>
              </cite>
            </blockquote>
          </div>

          {/* Panel 5 — Specifications */}
          <div className="story__panel story__panel--p5" ref={panelRefs[4]}>
            <header className="story__p5-head">
              <span className="eyebrow">§ Physical Properties</span>
              <h3 className="story__p5-title">
                Documented as <em>one revolution.</em>
              </h3>
            </header>
            <dl className="story__specs">
              <div className="story__spec">
                <dt className="eyebrow">Plates</dt>
                <dd className="story__spec-val">176</dd>
                <dd className="story__spec-note">hand-rendered</dd>
              </div>
              <div className="story__spec">
                <dt className="eyebrow">Cadence</dt>
                <dd className="story__spec-val">24fps</dd>
                <dd className="story__spec-note">cinematic interval</dd>
              </div>
              <div className="story__spec">
                <dt className="eyebrow">Runtime</dt>
                <dd className="story__spec-val">7.33"</dd>
                <dd className="story__spec-note">scrubbed linearly</dd>
              </div>
              <div className="story__spec">
                <dt className="eyebrow">Edition</dt>
                <dd className="story__spec-val">500</dd>
                <dd className="story__spec-note">Munken Polar 150gsm</dd>
              </div>
            </dl>
            <p className="story__p5-foot">
              <em>End of sequence.</em> &nbsp;Continue ↓ for the Index.
            </p>
          </div>
        </div>

        {/* Bottom editorial chrome */}
        <footer className="story__chrome story__chrome--bottom">
          <div className="story__chrome-cell">
            <span className="eyebrow">Subject</span>
            <span className="story__annotation">
              <em>Untitled (Revolution)</em>, 2026
            </span>
          </div>

          <div className="story__progress">
            <div className="story__progress-track">
              <div className="story__progress-bar" ref={progressBarRef} />
            </div>
            <div className="story__progress-marks" aria-hidden>
              {CHAPTERS.map((c, i) => {
                const restPhases = PHASES.filter((p) => p.kind === 'rest')
                const rest = restPhases[i]
                const midpoint = (rest.from + rest.to) / 2
                return (
                  <span
                    key={c.id}
                    className="story__progress-mark"
                    style={{ left: `${midpoint * 100}%` }}
                  />
                )
              })}
            </div>
            <span className="mono story__progress-pct" ref={percentRef}>
              00%
            </span>
          </div>

          <div className="story__chrome-cell story__chrome-cell--right">
            <span className="eyebrow">Scroll to traverse</span>
            <span className="mono story__cadence">24fps · 1366×768</span>
          </div>
        </footer>

        {/* Loading overlays */}
        {failed && (
          <div className="story__overlay">
            <p>
              No frames found in <code>/public/frames/</code>
            </p>
          </div>
        )}
        {!failed && loaded < TOTAL_FRAMES && (
          <div className="story__overlay story__overlay--loading">
            <div className="story__loader-mark">
              <span className="story__loader-ring" />
              <span className="mono">{String(progress).padStart(3, ' ')}%</span>
            </div>
            <span className="eyebrow">Composing plates</span>
          </div>
        )}
      </div>

      {/* Invisible scroll spacers — drive the timeline */}
      <div className="story__spacers" aria-hidden>
        <div className="story__spacer story__spacer--rest" />
        <div className="story__spacer story__spacer--trans" />
        <div className="story__spacer story__spacer--rest" />
        <div className="story__spacer story__spacer--trans" />
        <div className="story__spacer story__spacer--rest" />
        <div className="story__spacer story__spacer--trans" />
        <div className="story__spacer story__spacer--rest" />
        <div className="story__spacer story__spacer--trans" />
        <div className="story__spacer story__spacer--rest" />
      </div>
    </section>
  )
}
