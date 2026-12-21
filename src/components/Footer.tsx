import { NAV } from '../content'
import { cms } from '../lib/sanity'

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
              {cms.settings.socials.links.map(s => <li key={s.label}><a className="footer__link" href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a></li>)}
            </ul>
          </div>
          <div>
            <h2 className="footer__heading">Contact</h2>
            <ul className="footer__list">
              <li><a className="footer__link" href={`mailto:${cms.settings.contact.email}`}>{cms.settings.contact.email}</a></li>
            </ul>
          </div>
        </div>
        <div className="footer__bar">
          <span className="brand">Prowler Racing</span>
          <p className="footer__copy">© {new Date().getFullYear()} {cms.settings.footer.text}</p>
        </div>
      </div>
    </footer>
  )
}
