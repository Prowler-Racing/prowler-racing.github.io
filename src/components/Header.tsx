import { useEffect, useState } from 'react'
import { NAV } from '../content'

export default function Header() {
  const [dark, setDark] = useState(true)
  const [top, setTop] = useState(true)
  const [hidden, setHidden] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let last = scrollY
    const onScroll = () => {
      const y = scrollY
      setDark(y < innerHeight - 96)
      setTop(y <= 160)
      setHidden(y > last && y > 160)
      last = y
    }
    onScroll()
    addEventListener('scroll', onScroll, { passive: true })
    return () => removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className={`header ${dark ? 'header--dark' : ''} ${top && !open ? 'header--clear' : ''} ${hidden && !open ? 'header--hidden' : ''}`}>
      <div className="header__bar">
        <div className="header__inner">
          <a className="brand" href="#top" aria-label="Prowler Racing home">
            <img className="brand__logo brand__logo--black" src={`${import.meta.env.BASE_URL}prowler-logo-black.png`} alt="" width="1082" height="427" />
            <img className="brand__logo brand__logo--white" src={`${import.meta.env.BASE_URL}prowler-logo-white.png`} alt="" width="1082" height="427" />
            <img className="brand__name brand__name--black" src={`${import.meta.env.BASE_URL}prowler-wordmark-black.svg`} alt="" width="7109" height="640" />
            <img className="brand__name brand__name--white" src={`${import.meta.env.BASE_URL}prowler-wordmark-white.svg`} alt="" width="7109" height="640" />
          </a>
          <nav aria-label="Primary">
            <ul id="primary-nav" className={`nav-list ${open ? 'open' : ''}`} onClick={() => setOpen(false)}>
              {NAV.map(n => <li key={n.href}><a className="nav-link" href={n.href}>{n.label}</a></li>)}
            </ul>
          </nav>
          <button className="hamburger" type="button" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="primary-nav" onClick={() => setOpen(o => !o)}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              {open ? <path d="M5 5l14 14M19 5L5 19" /> : <><path d="M2 8h20" /><path d="M2 16h20" /></>}
            </svg>
          </button>
        </div>
      </div>
    </header>
  )
}
