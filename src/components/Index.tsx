import './Index.css'

const issues = [
  {
    no: '01',
    title: 'A Single Revolution',
    status: 'Current',
    date: 'V. 2026',
    note: 'In circulation. Edition of 500.',
  },
  {
    no: '02',
    title: 'The Slow Bloom',
    status: 'Forthcoming',
    date: 'IX. 2026',
    note: 'A botanical study, frame by frame.',
  },
  {
    no: '03',
    title: 'On Patina',
    status: 'In production',
    date: 'I. 2027',
    note: 'A meditation on oxidation and time.',
  },
  {
    no: '04',
    title: 'Untitled (Folded)',
    status: 'Commissioned',
    date: 'V. 2027',
    note: 'With Atelier Krait. Subject undisclosed.',
  },
]

export function IndexSection() {
  return (
    <section id="index" className="index section">
      <div className="container">
        <header className="index__head">
          <span className="eyebrow">§ 04 — The Index</span>
          <h2 className="index__title">
            Past, present, &amp;
            <br />
            <em>forthcoming</em> issues.
          </h2>
        </header>

        <ol className="index__list">
          {issues.map((issue, i) => (
            <li className="index__row" key={issue.no}>
              <div className="index__no mono">№ {issue.no}</div>
              <div className="index__title-cell">
                <span className="index__cite">
                  <em>{issue.title}</em>
                </span>
                <span className="index__note">{issue.note}</span>
              </div>
              <div className="index__status">
                <span className={`index__pill index__pill--${i === 0 ? 'live' : 'pending'}`}>
                  {issue.status}
                </span>
              </div>
              <div className="index__date mono">{issue.date}</div>
              <div className="index__arrow" aria-hidden>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <path d="M5 15 L15 5 M7 5 H15 V13" stroke="currentColor" strokeWidth="1.2" />
                </svg>
              </div>
            </li>
          ))}
        </ol>

        <div className="index__cta-row">
          <div className="index__cta-text">
            <p className="eyebrow">Subscribe</p>
            <p className="index__cta-line">
              Four issues per annum.
              <br />
              Posted on the first Friday of February, May, September, &amp; November.
            </p>
          </div>

          <form
            className="index__form"
            onSubmit={(e) => e.preventDefault()}
            aria-label="Subscribe to FOLIO"
          >
            <input
              type="email"
              placeholder="your.address@studio.com"
              className="index__input"
              required
            />
            <button type="submit" className="index__submit">
              <span>Reserve №&nbsp;02</span>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
                <path d="M1 7 H12 M8 3 L12 7 L8 11" stroke="currentColor" strokeWidth="1.3" />
              </svg>
            </button>
          </form>
        </div>
      </div>
    </section>
  )
}
