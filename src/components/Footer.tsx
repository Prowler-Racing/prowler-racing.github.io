import { NAV, SOCIAL, ADDRESS, TEAM } from '../content'

export default function Footer() {
  return (
    <footer className="footer" id="contact">
      <div className="footer__inner">
        <div className="footer__cols" data-fade>
          <nav aria-label="Footer navigation">
            <h2 className="footer__heading">Navigation</h2>
            <ul className="footer__list">
              {NAV.map(n => <li key={n.href}><a className="footer__link" href={n.href}>{n.label}</a></li>)}
            </ul>
          </nav>
          <div>
            <h2 className="footer__heading">Follow</h2>
            <ul className="footer__list">
              {SOCIAL.map(s => <li key={s.label}><a className="footer__link" href={s.href} target="_blank" rel="noopener noreferrer">{s.label}</a></li>)}
            </ul>
          </div>
          <div>
            <h2 className="footer__heading">Find us</h2>
            <address>{ADDRESS.map(l => <span key={l} style={{ display: 'block' }}>{l}</span>)}</address>
          </div>
        </div>
        <div className="footer__bar">
          <span className="brand">{TEAM}</span>
          <p className="footer__copy">© {new Date().getFullYear()} {TEAM}</p>
        </div>
      </div>
    </footer>
  )
}
