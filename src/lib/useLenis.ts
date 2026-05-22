import { useEffect } from 'react'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

// Module-level singleton so other components (e.g. ScrollStory) can
// drive programmatic scrolls through Lenis. ScrollTrigger's built-in
// snap calls window.scrollTo directly, which Lenis fights on the next
// frame; we need to route programmatic scroll through Lenis itself.
let lenisInstance: Lenis | null = null
export function getLenis(): Lenis | null {
  return lenisInstance
}

export function useLenis() {
  useEffect(() => {
    const lenis = new Lenis({
      // Lower lerp = more cushion (1 = no smoothing, 0 = infinite easing)
      lerp: 0.075,
      smoothWheel: true,
      wheelMultiplier: 0.85,
      touchMultiplier: 1.4,
    })
    lenisInstance = lenis

    lenis.on('scroll', ScrollTrigger.update)

    const raf = (time: number) => lenis.raf(time * 1000)
    gsap.ticker.add(raf)
    gsap.ticker.lagSmoothing(0)

    return () => {
      gsap.ticker.remove(raf)
      lenis.destroy()
      lenisInstance = null
    }
  }, [])
}
