import { useEffect, useState } from 'react'
import './Masthead.css'

export function Masthead() {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className={`masthead ${scrolled ? 'masthead--condensed' : ''}`}>
      <div className="masthead__inner">
        <a href="#top" className="masthead__brand">
          <span className="masthead__brand-mark">F</span>
          <span className="masthead__brand-name">FOLIO</span>
          <span className="masthead__brand-sub mono">A SLOW MAGAZINE</span>
        </a>

        <nav className="masthead__nav">
          <a href="#issue">Issue 01</a>
          <a href="#manifesto">Manifesto</a>
          <a href="#index">Index</a>
          <a href="#colophon">Colophon</a>
        </nav>

        <div className="masthead__meta">
          <span className="mono masthead__date">MMXXVI · NO. 01</span>
          <a href="#subscribe" className="masthead__subscribe">
            Subscribe
            <svg
              width="10"
              height="10"
              viewBox="0 0 10 10"
              fill="none"
              aria-hidden
            >
              <path d="M1 9 L9 1 M3 1 H9 V7" stroke="currentColor" strokeWidth="1.2" />
            </svg>
          </a>
        </div>
      </div>
      <div className="masthead__rule" />
    </header>
  )
}
