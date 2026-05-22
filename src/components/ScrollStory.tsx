import { useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { getLenis } from '../lib/useLenis'
import './ScrollStory.css'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const TOTAL_FRAMES = 176
const FRAME_WIDTH = 1366
const FRAME_HEIGHT = 768
const FRAME_EXT = 'jpg'

const framePath = (i: number) =>
  `/frames/ezgif-frame-${String(i).padStart(3, '0')}.${FRAME_EXT}`

/**
 * Story timeline (continuous-rotation model):
 *
 * The wallet rotates on EVERY scroll-tick — no flat-hold zones. The 5
 * chapter "rest frames" act as keyframe waypoints: each is anchored at
 * an evenly-spaced progress checkpoint, and the canvas linearly
 * interpolates the frame index between adjacent keyframes. So scrolling
 * always moves the picture; the chapters are just stop-targets that the
 * snap rig pulls you onto when you stop scrolling.
 *
 * Progress 0 → 1 spans the entire pinned story; chapter checkpoints sit
 * evenly along it (0, 0.25, 0.5, 0.75, 1).
 */

const CHAPTERS = [
  { id: 1, restFrame: 18, label: 'I — Masthead' },
  { id: 2, restFrame: 55, label: 'II — Title' },
  { id: 3, restFrame: 92, label: 'III — Manifesto' },
  { id: 4, restFrame: 130, label: 'IV — Quotation' },
  { id: 5, restFrame: 165, label: 'V — Properties' },
] as const

// Evenly-spaced chapter checkpoints in normalized scroll progress.
// CHECKPOINTS[i] is where CHAPTERS[i].restFrame is shown exactly.
const CHECKPOINTS = CHAPTERS.map((_, i) => i / (CHAPTERS.length - 1))

const nearest = (target: number, values: number[]) =>
  values.reduce((a, b) =>
    Math.abs(b - target) < Math.abs(a - target) ? b : a
  )

// smoothstep — softer in/out than easeInOutQuad
const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

// Linear interpolation between adjacent chapter keyframes. Linear (not
// eased) is deliberate — the user wants constant frame-velocity per
// scroll-pixel so the wallet never *feels* like it pauses at a chapter.
const frameAt = (progress: number): number => {
  const clamped = Math.max(0, Math.min(1, progress))
  const segs = CHAPTERS.length - 1 // 4 segments between 5 chapters
  const segFloat = clamped * segs
  const lo = Math.min(segs - 1, Math.floor(segFloat))
  const t = segFloat - lo
  const fromFrame = CHAPTERS[lo].restFrame
  const toFrame = CHAPTERS[lo + 1].restFrame
  return fromFrame + (toFrame - fromFrame) * t
}

// Which chapter (index) is the user closest to? Used for chrome label.
const chapterAt = (progress: number): number => {
  const segs = CHAPTERS.length - 1
  return Math.round(Math.max(0, Math.min(1, progress)) * segs)
}

// Opacity envelope for a chapter's overlay text. Peaks at the chapter's
// checkpoint and fades symmetrically as progress moves away. Adjacent
// chapters' fade windows slightly overlap so the text cross-fades
// rather than gapping out to black between chapters.
const sectionOpacity = (progress: number, chapterIdx: number): number => {
  const checkpoint = CHECKPOINTS[chapterIdx]
  if (checkpoint === undefined) return 0
  const distance = Math.abs(progress - checkpoint)

  // Spacing between adjacent chapters in progress units (e.g. 0.25 for 5)
  const spacing = 1 / (CHAPTERS.length - 1)
  // Hold at full opacity within this distance of the checkpoint.
  const FULL = spacing * 0.18
  // Linearly fade to zero by this distance — set just past half-spacing
  // so adjacent chapters cross-fade for a brief moment in the middle.
  const FADE = spacing * 0.6

  if (distance < FULL) return 1
  if (distance > FADE) return 0
  const t = 1 - (distance - FULL) / (FADE - FULL)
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
      const ctx = canvas.getContext('2d', { alpha: false })
      if (!ctx) return

      // Backing store matches the canvas's *display* size × devicePixelRatio
      // so frames are rendered at native resolution instead of being scaled
      // up by the browser — that scaling is a major source of perceived
      // jitter during the scrub. Re-run on viewport resize.
      let displayWidth = 0
      let displayHeight = 0
      const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        const rect = canvas.getBoundingClientRect()
        const w = Math.round(rect.width * dpr)
        const h = Math.round(rect.height * dpr)
        if (w === displayWidth && h === displayHeight) return
        displayWidth = w
        displayHeight = h
        canvas.width = w
        canvas.height = h
      }
      resize()
      window.addEventListener('resize', resize, { passive: true })

      // Cover-fit math (replicating CSS `object-fit: cover`) so we always
      // know the exact draw rect for an image of frame aspect ratio.
      const frameAspect = FRAME_WIDTH / FRAME_HEIGHT
      const coverRect = () => {
        const cw = canvas.width
        const ch = canvas.height
        const canvasAspect = cw / ch
        let dw: number, dh: number, dx: number, dy: number
        if (canvasAspect > frameAspect) {
          dw = cw
          dh = cw / frameAspect
          dx = 0
          dy = (ch - dh) / 2
        } else {
          dh = ch
          dw = ch * frameAspect
          dx = (cw - dw) / 2
          dy = 0
        }
        return { dx, dy, dw, dh }
      }

      // Decode each JPEG into an ImageBitmap up front. ImageBitmap is GPU
      // friendly and drawImage'd much faster than HTMLImageElement, which
      // matters when we draw two per frame for the cross-fade.
      const bitmaps: (ImageBitmap | null)[] = new Array(TOTAL_FRAMES).fill(null)
      // Tracks the most recent progress so out-of-order bitmap loads can
      // repaint the *currently visible* frame, not just frame 1.
      let currentProgress = 0
      let loadedCount = 0
      let failedCount = 0
      let cancelled = false

      for (let i = 0; i < TOTAL_FRAMES; i++) {
        const idx = i
        fetch(framePath(idx + 1))
          .then((res) => {
            if (!res.ok) throw new Error('frame fetch failed')
            return res.blob()
          })
          .then((blob) => createImageBitmap(blob))
          .then((bmp) => {
            if (cancelled) {
              bmp.close()
              return
            }
            bitmaps[idx] = bmp
            loadedCount++
            setLoaded(loadedCount)
            // Repaint with the latest progress so the first visible
            // frame appears as soon as its bitmap finishes decoding,
            // regardless of load order.
            render(currentProgress)
          })
          .catch(() => {
            failedCount++
            if (failedCount > TOTAL_FRAMES / 2) setFailed(true)
          })
      }

      const render = (progress: number) => {
        currentProgress = progress
        const f = frameAt(progress)
        // Sub-frame index — fractional part is used to cross-fade
        // between adjacent frames so transitions look smooth instead
        // of stepped.
        const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, f))
        const lo = Math.floor(clamped)
        const hi = Math.min(TOTAL_FRAMES - 1, lo + 1)
        // Apply smoothstep to the blend itself so cross-fades ease in
        // and out rather than ramping linearly — removes the perceived
        // edge as adjacent frames swap.
        const raw = clamped - lo
        const blend = raw * raw * (3 - 2 * raw)

        const imgA = bitmaps[lo]
        const imgB = bitmaps[hi]
        if (imgA) {
          const { dx, dy, dw, dh } = coverRect()
          ctx.globalAlpha = 1
          ctx.drawImage(imgA, dx, dy, dw, dh)
          if (blend > 0 && imgB) {
            ctx.globalAlpha = blend
            ctx.drawImage(imgB, dx, dy, dw, dh)
            ctx.globalAlpha = 1
          }
        }

        // Chrome shows the nearest frame (for the counter readout)
        const idx = raw < 0.5 ? lo : hi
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

      const st = ScrollTrigger.create({
        trigger: container,
        start: 'top top',
        end: 'bottom bottom',
        // Lower scrub now that we drive snap manually — too much lag
        // makes the snap settle take seconds. ~0.7s still smooths
        // perceived motion without making the canvas chase its target.
        scrub: 0.7,
        pin: sticky,
        anticipatePin: 1,
        onUpdate: (self) => render(self.progress),
        // Fires once during ScrollTrigger.create() itself (before the
        // `st` binding is initialized), so we must read progress off
        // `self` rather than the outer reference.
        onRefresh: (self) => {
          resize()
          render(self.progress)
        },
      })

      // Snap, driven through Lenis. We can't use ScrollTrigger's `snap:`
      // because it scrollTo's the window directly and Lenis fights it on
      // the next frame. We also can't rely on Lenis's `scroll` event
      // going idle — Lenis lerps asymptotically and keeps emitting
      // micro-deltas for a long time after the user stops. The reliable
      // signal is `st.progress` plateau, polled per rAF.
      let snapping = false
      let snapSafetyTimer: number | undefined
      let lastProgress = -1
      let stillTicks = 0
      let rafId = 0
      const IDLE_TICKS = 3 // ~50ms at 60fps before snap considers scroll settled

      const trySnap = () => {
        if (snapping) return
        const lenis = getLenis()
        if (!lenis) return
        const progress = st.progress
        const target = nearest(progress, CHECKPOINTS)
        // Already at (or extremely close to) a checkpoint — nothing to do.
        if (Math.abs(target - progress) < 0.01) return
        const y = st.start + target * (st.end - st.start)
        snapping = true
        // Safety: clear the flag even if onComplete never fires (e.g.
        // user interrupts the snap mid-animation).
        if (snapSafetyTimer !== undefined) window.clearTimeout(snapSafetyTimer)
        snapSafetyTimer = window.setTimeout(() => { snapping = false }, 1500)
        lenis.scrollTo(y, {
          duration: 0.3,
          easing: (t: number) => 1 - Math.pow(1 - t, 3),
          onComplete: () => {
            snapping = false
            if (snapSafetyTimer !== undefined) {
              window.clearTimeout(snapSafetyTimer)
              snapSafetyTimer = undefined
            }
          },
        })
      }

      const tick = () => {
        if (cancelled) return
        rafId = requestAnimationFrame(tick)
        const p = st.progress
        if (Math.abs(p - lastProgress) < 0.0001) {
          stillTicks++
          if (stillTicks === IDLE_TICKS) trySnap()
        } else {
          stillTicks = 0
        }
        lastProgress = p
      }
      rafId = requestAnimationFrame(tick)

      return () => {
        cancelled = true
        cancelAnimationFrame(rafId)
        if (snapSafetyTimer !== undefined) window.clearTimeout(snapSafetyTimer)
        window.removeEventListener('resize', resize)
        bitmaps.forEach((b) => b?.close())
        st.kill()
      }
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
              {CHAPTERS.map((c, i) => (
                <span
                  key={c.id}
                  className="story__progress-mark"
                  style={{ left: `${CHECKPOINTS[i] * 100}%` }}
                />
              ))}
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

      {/* Single continuous scroll spacer — drives the timeline. The
          continuous-rotation model doesn't need alternating rest/trans
          regions because every scroll-pixel maps to a unique frame. */}
      <div className="story__spacers" aria-hidden>
        <div className="story__spacer story__spacer--continuous" />
      </div>
    </section>
  )
}
