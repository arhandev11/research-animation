import './Colophon.css'

export function Colophon() {
  return (
    <footer id="colophon" className="colophon">
      <div className="container colophon__container">
        <div className="colophon__mark">
          <span className="colophon__big-f">F</span>
          <div className="colophon__mark-words">
            <span className="colophon__word colophon__word--1">FOLIO</span>
            <span className="colophon__word colophon__word--2">FOLIO</span>
            <span className="colophon__word colophon__word--3">FOLIO</span>
            <span className="colophon__word colophon__word--4">FOLIO</span>
          </div>
        </div>

        <div className="colophon__columns">
          <div className="colophon__col">
            <span className="eyebrow">Editorial</span>
            <ul>
              <li><a href="#">Submissions</a></li>
              <li><a href="#">Letters</a></li>
              <li><a href="#">Errata</a></li>
              <li><a href="#">Stockists</a></li>
            </ul>
          </div>

          <div className="colophon__col">
            <span className="eyebrow">House</span>
            <ul>
              <li><a href="#">About</a></li>
              <li><a href="#">Contributors</a></li>
              <li><a href="#">Press</a></li>
              <li><a href="#">Studio</a></li>
            </ul>
          </div>

          <div className="colophon__col">
            <span className="eyebrow">Elsewhere</span>
            <ul>
              <li><a href="#">Instagram</a></li>
              <li><a href="#">Are.na</a></li>
              <li><a href="#">RSS</a></li>
              <li><a href="#">Newsletter</a></li>
            </ul>
          </div>

          <div className="colophon__col colophon__col--note">
            <span className="eyebrow">Set in</span>
            <p className="colophon__type-note">
              <em>Fraunces</em> by Phaedra Charles &amp; Flavia Zimbardi,
              <em> Bricolage Grotesque</em> by Mathieu Triay, and
              <em> JetBrains Mono</em> by Philipp Nurullin.
            </p>
            <p className="colophon__type-note">
              Printed on Munken Polar 150gsm. Bound by hand in Amsterdam.
            </p>
          </div>
        </div>

        <div className="colophon__rule" />

        <div className="colophon__base">
          <p className="mono colophon__legal">
            © FOLIO PRESS · MMXXVI · ALL RIGHTS RESERVED
          </p>
          <p className="mono colophon__issn">ISSN 3041-0287</p>
          <p className="mono colophon__credit">
            Composed by Studio Krait · Amsterdam &amp; Surabaya
          </p>
        </div>
      </div>
    </footer>
  )
}
