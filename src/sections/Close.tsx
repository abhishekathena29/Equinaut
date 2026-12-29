import { useRef, useState } from 'react'
import bench from '../assets/renders/bench.webp'
import exploded from '../assets/renders/exploded.webp'
import liner from '../assets/renders/liner.webp'
import torso from '../assets/renders/torso.webp'
import maliha from '../assets/team/maliha.webp'
import mirae from '../assets/team/mirae.webp'
import { BUYERS, PARTS, REVENUE, RISKS, SOURCES, TESTS } from '../data'
import { ease, ramp, show, useTrack } from '../lib/scroll'
import { Mark, PleatImage, Rise, Unfold } from '../lib/ui'
import { Fold } from './Backdrop'

export function Proof() {
  return (
    <section id="proof" className="block">
      <Fold bg="#15171c" dark />
      <div className="wrap" id="prototype" data-stops="0">
        <div className="head"><Unfold>The prototype, checked on screen and ready to print</Unfold>
          <p>A one-third scale torso, about 27 cm tall, shows how the layers go together. A full-size bench tests the pleats and the ratchet. Neither has been printed yet.</p></div>
        <div className="gallery">
          <PleatImage src={torso} ratio={659 / 783} className="g1" alt="Render of the torso model with a viewing window showing the orange pleated liner" caption="Torso model with the viewing window fitted" />
          <PleatImage src={liner} ratio={659 / 783} className="g2" alt="Render of the torso with its front shell removed" caption="Front shell removed to show the liner" />
          <PleatImage src={bench} ratio={779 / 475} className="g3" alt="Render of the ratchet and pleat test bench" caption="Test bench, pleats open at 120°" />
          <PleatImage src={exploded} ratio={679 / 769} className="g4" alt="Render of the torso model with its parts separated" caption="All the torso parts, separated" />
        </div>
        <details className="parts"><summary>Full print list: 28 numbered parts, about 1.15 kg of filament</summary>
          <div className="scroll"><table><thead><tr>{['No.', 'Part', 'Qty', 'Material', 'Supports', 'Size, mm', 'Each'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>{PARTS.map((r) => <tr key={r[0]} className={r[2] === 'Opt.' ? 'opt' : ''}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody></table></div>
          <p className="fine">Opt. = optional. Start with a 0.4 mm nozzle, 0.2 mm layers, 3 walls and 10–15% infill. Weights are estimates before supports.</p></details>
      </div>

      <div className="wrap tests" id="tests" data-stops="0">
        <div className="head"><Unfold>Three questions answered on paper, three for the bench</Unfold><p>Everything so far is research, geometry and modelling. The next three answers have to come from experiments, and each has a pass mark set in advance.</p></div>
        <ol>{TESTS.map(([ok, q, a, m], i) => <Rise as="li" key={q} delay={(i % 3) * 90} className={ok ? 'ok' : ''}><span className="st">{ok ? 'Answered' : 'Next'}</span><h3>{q}</h3><p className="ans">{a}</p><p className="fine">{m}</p></Rise>)}</ol>
      </div>

      <div className="wrap risks" id="risks" data-stops="0">
        <Unfold>What could go wrong, and our plan for it</Unfold>
        <ul>{RISKS.map(([r, m], i) => <Rise as="li" key={r} delay={i * 60}><h3>{r}</h3><p>{m}</p></Rise>)}</ul>
        <p className="fine lim">The printed model is a demonstrator, not for wear or flight. It can’t show pressure, leak, oxygen-safety or wear performance, and printed TPU behaves differently from pleated fabric, so the tests get repeated with cloth. NASA has already changed shoulder bearing spacing with a cable and ratchet. What’s new here is the pleated liner the ratchet tunes.</p>
      </div>
    </section>
  )
}

// Business figures in USD, converted from rupees at about ₹93.5 to the dollar (December 2026)
const KIT = 5350, RESEARCH = 16050, FIXED = 64200, DEV = 48150, TANK = RESEARCH + 16 * KIT
const usd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`
export function Business() {
  const [units, setUnits] = useState(9)
  const [cust, setCust] = useState(1)
  const net = RESEARCH + units * KIT - FIXED
  return (
    <section id="business" className="block">
      <Fold bg="#ff9468" />
      <div className="wrap" id="market" data-stops="0">
        <div className="head"><Unfold>We supply the fit. They build the suit.</Unfold>
          <p>Whole suits need pressure systems, life support and very deep pockets. Collins Aerospace received $37 million for four milestones, delivered no flight hardware, and left its task orders in 2024. Equinaut stays narrow: an adaptive liner and tuning kit that slots into other companies’ suits.</p></div>
        <div className="facts">
          <Rise><b>US$3.1 bn</b><p>Combined maximum value of NASA’s original xEVAS spacesuit contracts</p></Rise>
          <Rise delay={90}><b>15 of 38</b><p>NASA astronauts are women, about 39%</p></Rise>
          <Rise delay={180}><b>10 to 5</b><p>Hard sizes per dimension, with the liner taking up the difference (calculated)</p></Rise>
        </div>
        <div className="buyers"><h3>Who we’d approach first</h3><ul>{BUYERS.map(([n, w], i) => <Rise as="li" key={n} delay={i * 60}><b>{n}</b><p>{w}</p></Rise>)}</ul><p className="fine">These are target customers. We have no agreements with them yet. The first tests would run in training suits and underwater facilities, before anything flies.</p></div>
      </div>

      <div className="wrap" id="money" data-stops="0">
        <div className="money">
          <div><Unfold>Break-even sits at nine kits a year</Unfold>
            <p>Each kit sells for $8,560 and costs $3,210 to make, leaving {usd(KIT)}, or 62.5%. One research project adds {usd(RESEARCH)}. Fixed costs are {usd(FIXED)} a year.</p>
            <label className="sl" htmlFor="units"><span>Kits sold in a year</span><output htmlFor="units">{units}</output></label>
            <input id="units" type="range" min={0} max={16} value={units} onChange={(e) => setUnits(+e.target.value)} />
            <p className="verdict" aria-live="polite">{net < 0 ? `${usd(-net)} short of break-even` : net === 0 ? 'Exactly break-even' : `${usd(net)} surplus`}</p>
          </div>
          <div className="tank" role="img" aria-label={`Contribution of ${usd(RESEARCH + units * KIT)} against fixed costs of ${usd(FIXED)}`}>
            <i className="rd" style={{ height: `${(RESEARCH / TANK) * 100}%` }}>Research project</i>
            {Array.from({ length: 16 }, (_, i) => <i key={i} className={`u ${i < units ? 'on' : ''}`} style={{ height: `${(KIT / TANK) * 100}%`, transitionDelay: `${i * 12}ms` }} />)}
            <span style={{ bottom: `${(FIXED / TANK) * 100}%` }}>Fixed costs, {usd(FIXED)}</span>
          </div>
        </div>
        <div className="scale">
          <div><h3>Each new customer makes the research cheaper</h3><p>The first two development stages cost about {usd(DEV)}, and most of that work can be reused.</p>
            <div className="seg" role="radiogroup" aria-label="Number of customers">{[1, 2, 3].map((n) => <button key={n} role="radio" aria-checked={cust === n} onClick={() => setCust(n)}>{n === 1 ? '1 customer' : `${n} customers`}</button>)}</div></div>
          <div className="split">{Array.from({ length: cust }, (_, i) => <i key={`${cust}-${i}`}><b>{usd(DEV / cust)}</b>each</i>)}</div>
        </div>
        <ol className="rev">{REVENUE.map(([t, d], i) => <Rise as="li" key={t} delay={i * 80}><h3>{t}</h3><p>{d}</p></Rise>)}</ol>
      </div>
    </section>
  )
}

export function Route() {
  const path = useRef<SVGPathElement>(null), clip = useRef<SVGRectElement>(null), dot = useRef<HTMLElement>(null), st = useRef<(HTMLLIElement | null)[]>([])
  const head = useRef<HTMLDivElement>(null)
  const ref = useTrack<HTMLElement>((p) => {
    const t = ease(ramp(p, 0.24, 0.95))
    const el = path.current!
    const q = el.getPointAtLength(t * el.getTotalLength())
    clip.current!.setAttribute('width', String(q.x + 20)); dot.current!.style.left = `${q.x / 10}%`; dot.current!.style.top = `${q.y / 5.6}%`
    show(head.current, p, 0.2, 0.27)
    ;[0.3, 0.52, 0.76].forEach((a, i) => show(st.current[i] as never, p, a, a + 0.08, 2, 3, 30))
  })
  return (
    <section id="route" ref={ref} className="pin" style={{ height: '520vh' }} data-stops="0.42 0.65 0.95">
      <Fold bg="#0d0e12" dark />
      <div className="stick over route">
        <svg viewBox="0 0 1000 560" preserveAspectRatio="none" aria-hidden="true"><clipPath id="sofar"><rect ref={clip} x="-20" y="0" width="0" height="560" /></clipPath><path className="tr" d="M-10 470C220 455 300 380 470 300S760 130 1010 70" /><path ref={path} className="go" clipPath="url(#sofar)" d="M-10 470C220 455 300 380 470 300S760 130 1010 70" /></svg><i ref={dot} className="ship" aria-hidden="true" />
        <div className="head" ref={head}><h2>$5,350 gets us from a model to a tested prototype</h2></div>
        <ol>
          <li ref={(e) => { st.current[0] = e }}><b>$5,350</b><h3>Tested liner prototype</h3><p>Fabric, three mannequin sizes, pressure mapping, cyclic testing and mentoring. Funded by sponsors, competition prizes and crowdfunding.</p></li>
          <li ref={(e) => { st.current[1] = e }}><b>$42,800</b><h3>Liner and tuning system, integrated</h3><p>We’d apply to NIDHI-PRAYAS, PRISM and the IN-SPACe Seed Fund, which offers Indian space start-ups up to about $107,000.</p></li>
          <li ref={(e) => { st.current[2] = e }}><b>$535,000</b><h3>Qualification with a suit partner, from 2030</h3><p>Tests at true suit pressure, and flammability in pure oxygen. IN-SPACe’s Technology Adoption Fund could cover up to 60%, or about $321,000.</p></li>
        </ol>
      </div>
    </section>
  )
}

const TEAM = [
  {
    name: 'Maliha Ganesh', photo: maliha, role: 'Leads the problem statement, design and materials, testing, and fundraising.',
    bio: [
      'Hi, I’m Maliha Ganesh from Singapore American School! I grew up in Bangalore before moving to Singapore, and I’m really interested in learning about the world around me, especially topics surrounding women and inequality. I love being in curious environments, meeting new people, and exploring ideas that challenge the way I think.',
      'Being part of Equinaut is an exciting opportunity to combine these interests and contribute to making space exploration more inclusive. Outside of school, I’m usually listening to music — I like to think I have a pretty good soundtrack for just about everything.',
    ],
  },
  {
    name: 'Mirae L’Heureux', photo: mirae, role: 'Leads the business: go-to-market, competition, route to customers and the economic model.',
    bio: [
      'Hi, I’m Mirae from Singapore American School! I love playing touch rugby, biking around the city at night, and running all my business ideas by my cat (who has yet to reject a pitch).',
      'Being involved in SWE (Society of Women Engineers) at school has made me passionate about breaking barriers for women in STEM, and Equinaut is one way I can help make sure women aren’t excluded from space missions simply because their suits don’t fit.',
    ],
  },
]
export function Team({ top }: { top: () => void }) {
  return (
    <section id="team" className="block team">
      <div className="wrap" id="people" data-stops="0">
        <Unfold>Two students, one stubborn question</Unfold>
        <div className="duo">
          {TEAM.map((t) => (
            <article key={t.name}>
              <PleatImage src={t.photo} ratio={5 / 6} speed={1.75} alt={`Portrait of ${t.name}`} />
              <div className="who"><h3>{t.name}</h3><p>{t.role}</p></div>
              <blockquote>{t.bio.map((q) => <p key={q}>{q}</p>)}</blockquote>
            </article>
          ))}
        </div>
        <p className="school">Both are in 11th grade at Singapore American School.</p>
        <div className="ment"><h3>With input from</h3><p><b>Dr Srimathy Kesan</b>Founder and CEO, Space Kidz India</p><p><b>Dr Brinda</b>Director, ISRO</p></div>
      </div>
      <div className="final" id="final" data-stops="1">
        <h2 className="huge">Fit the astronaut.<br />Give women the universe.</h2>
        <p>A future where no astronaut misses a mission because her suit does not fit.</p>
        <button className="btn" onClick={top}>Back to the start</button>
      </div>
      <footer>
        <div className="brand"><Mark size={46} /><span>equinaut<small>Adaptive spacesuit fit</small></span></div>
        <details><summary>Sources</summary><ul>{SOURCES.map(([t, u]) => <li key={u}><a href={u} target="_blank" rel="noreferrer">{t}</a></li>)}</ul>
          <p>Moon and Earth imagery: NASA. The 3D suit on this page is an illustration modelled on the prototype’s dimensions; its legs, forearms and gloves are not part of the prototype.</p></details>
        {import.meta.env.VITE_HOSTED !== '1' && <a href={`${import.meta.env.BASE_URL}Equinaut_technical_sheet.pdf`} target="_blank" rel="noreferrer">Technical sheet (PDF)</a>}
        <p>Presenting? Arrow keys or a clicker move through the story.</p>
      </footer>
    </section>
  )
}
