import { Fragment } from "react";
import Header from "./components/Header";
import Footer from "./components/Footer";
import { CarOrbit, CarStill } from "./lib/car";
import { CAR_NAME, HERO, HONORS, STEP_VIEWS, STORY_KEYS, TEAM_KEYS, TIGER_BODY, withBold } from "./content";
import { cms, focal, imgUrl, longDate, paragraphs, sponsorTiers, withTagline, type SImage } from "./lib/sanity";
import { useMotion } from "./lib/motion";

/** A Sanity image with a responsive srcset and the focal point set in the Studio. */
function Photo({ image, sizes, eager = false, className }: { image: SImage; sizes: string; eager?: boolean; className?: string }) {
  const max = image.width ?? 1600;
  const widths = [400, 800, 1200, 1800].filter((w) => w <= max);
  const set = (widths.length ? widths : [max]).map((w) => `${imgUrl(image, w)} ${w}w`).join(", ");
  return (
    <img
      className={className}
      src={imgUrl(image, Math.min(max, 1200))}
      srcSet={set}
      sizes={sizes}
      alt={image.alt ?? ""}
      width={image.width}
      height={image.height}
      loading={eager ? "eager" : "lazy"}
      style={{ objectPosition: focal(image) }}
    />
  );
}

/** Text from the Studio where **double asterisks** mean bold. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split("**").map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : <Fragment key={i}>{part}</Fragment>))}
    </>
  );
}

function Sponsors() {
  const { sponsors, contact } = cms.settings;
  return (
    <section className="sponsors" id="sponsors" aria-labelledby="sponsors-h">
      <div className="wrap">
        <h2 className="h-section" id="sponsors-h" data-reveal="lines">{sponsors.heading}</h2>
        <ul className="logos">
          {sponsorTiers().flatMap(({ tier, items }) =>
            items.map((s) => (
              <li key={s.name} className={tier ? `logos--${tier}` : undefined}>
                <a href={s.url} target="_blank" rel="noopener noreferrer">
                  <span className="logos__tile">
                    <img className={`on-${s.logo.ground ?? "light"}`} src={imgUrl(s.logo, 800)} alt="" width={s.logo.width} height={s.logo.height} loading="lazy" />
                  </span>
                  <span className="logos__name">{s.name}</span>
                  {tier && <span className="logos__tier">{tier[0].toUpperCase() + tier.slice(1)}</span>}
                </a>
              </li>
            )),
          )}
        </ul>
        <div className="ask" data-fade>
          <p>{contact.intro}</p>
          <a className="action" href={`mailto:${contact.email}`}>Email the team</a>
        </div>
      </div>
    </section>
  );
}

function Team() {
  const { team } = cms.settings;
  return (
    <section className="team" id="team" aria-labelledby="team-h">
      <div className="wrap">
        <h2 className="h-section" id="team-h" data-reveal="lines">{team.heading}</h2>
        {team.groupPhoto && (
          <figure className="team__group" data-fade>
            <Photo image={team.groupPhoto} sizes="(min-width: 80rem) 1168px, 100vw" />
          </figure>
        )}
        <ul className="members">
          {cms.team.map((m) => (
            <li key={m.name} data-fade>
              {m.portrait && (
                <figure className="members__photo">
                  <Photo image={m.portrait} sizes="(min-width: 64rem) 360px, (min-width: 40rem) 45vw, 100vw" />
                </figure>
              )}
              <h3>{m.name}</h3>
              <p className="members__role">{m.role}</p>
              <p className="members__bio"><Rich text={withBold(m.description, TEAM_KEYS[m.name])} /></p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Outreach() {
  const o = cms.settings.outreach;
  return (
    <section className="outreach" id="outreach" aria-labelledby="outreach-h">
      <div className="wrap">
        <h2 className="h-section" id="outreach-h" data-reveal="lines">{o.heading}</h2>
        <ol className="events">
          {cms.events.map((ev) => (
            <li key={ev.title} data-fade>
              {ev.photo && (
                <figure className="events__photo">
                  <Photo image={ev.photo} sizes="(min-width: 64rem) 400px, 100vw" />
                </figure>
              )}
              <div className="events__text">
                {ev.date ? <time dateTime={ev.date}>{longDate(ev.date)}</time> : <span>Date to be added</span>}
                <h3>{ev.title}</h3>
                <p>{ev.description.trim()}</p>
              </div>
            </li>
          ))}
          {o.showUpcoming && (
            <li data-fade>
              {o.upcomingImage && (
                <figure className="events__photo">
                  <Photo image={o.upcomingImage} sizes="(min-width: 64rem) 400px, 100vw" />
                </figure>
              )}
              <div className="events__text">
                <span>{o.upcomingDate}</span>
                <h3>{o.upcomingTitle}</h3>
                <p>{o.upcomingText}</p>
              </div>
            </li>
          )}
        </ol>
      </div>
    </section>
  );
}

export default function App() {
  useMotion();

  const { stem, story, tiger } = cms.settings;
  const storyText = withTagline(story.body);
  const storyBody = storyText.body.map((p) => withBold(p, STORY_KEYS));

  return (
    <>
      <a className="skip" href="#main-content">
        Skip to content
      </a>
      <Header />

      <main id="main-content">
        <section className="hero" id="top" aria-labelledby="hero-h">
          <video
            className="hero__video"
            src={`${import.meta.env.BASE_URL}hero.mp4`}
            poster={`${import.meta.env.BASE_URL}hero-poster.webp`}
            autoPlay={!matchMedia("(prefers-reduced-motion: reduce)").matches}
            muted
            loop
            playsInline
            aria-label="The Prowler Racing car on a salt flat, in a lit tunnel and on the track"
          />
          <div className="hero__content">
            <div className="hero__text">
              <h1 className="hero__heading" id="hero-h" data-reveal="rise">
                {HERO.heading}
              </h1>
            </div>
          </div>
        </section>

        <section className="slide" id="car" aria-labelledby="slide-h">
          <div className="slide__sticky">
            <h2 className="slide__wordmark" id="slide-h" data-reveal="chars">
              {CAR_NAME}
            </h2>
          </div>
          <CarStill
            view="top"
            label="Top-down view of the car"
            className="slide__car"
          />
        </section>

        <section className="honors" id="results" aria-labelledby="honors-h">
          <div className="wrap">
            <h2 className="visually-hidden" id="honors-h">{HONORS.heading}</h2>
            <ul className="honors__list">
              {HONORS.items.map((h) => (
                <li key={h.title}>
                  <p className="honors__title" data-reveal="lines">{h.title}</p>
                  <p className="honors__scope" data-fade>{h.scope}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="split stem" aria-labelledby="stem-h">
          <div className="wrap split__grid">
            <h2 className="h-section" id="stem-h" data-reveal="lines">{stem.heading}</h2>
            <div className="split__body">
              {paragraphs(stem.body).map((p) => <p key={p} className="lead" data-reveal="words">{p}</p>)}
            </div>
          </div>
        </section>

        <section className="pillars" id="story" aria-label="Our story">
          <div className="pillars__inner">
            <ul className="pillars__list">
              {[
                { title: story.heading, body: storyBody, tagline: storyText.tagline },
                { title: tiger.heading, body: TIGER_BODY, tagline: "" },
              ].map((row, i) => (
                <li className="pillar" key={row.title}>
                  <CarStill view={STEP_VIEWS[i % STEP_VIEWS.length].view} label={STEP_VIEWS[i % STEP_VIEWS.length].label} className="pillar__view" />
                  <div className="pillar__text">
                    <h3 className="pillar__title" data-reveal="lines">{row.title}</h3>
                    {row.body.map((p) => <p key={p} className="pillar__body" data-reveal="words"><Rich text={p} /></p>)}
                    {row.tagline && <p className="pillar__tagline" data-reveal="chars">{row.tagline}</p>}
                  </div>
                </li>
              ))}
            </ul>
            {tiger.image && (
              <figure className="tiger" data-fade>
                <div className="tiger__photo">
                  <Photo image={tiger.image} sizes="(min-width: 80rem) 1168px, 100vw" />
                </div>
                {tiger.credit && <figcaption>{tiger.credit.replace(/^Photo:\s*/i, "Taken by: ")}</figcaption>}
              </figure>
            )}
          </div>
        </section>

        <figure
          className="bleed"
          style={{ margin: 0 }}
          aria-label="Interactive 3D view of the car"
        >
          <CarOrbit orbit="bleed" className="bleed__view" label="The car, turning. Drag to rotate." />
        </figure>

        <Outreach />
        <Team />
        <Sponsors />
      </main>

      <Footer />
    </>
  );
}
