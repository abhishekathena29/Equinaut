import { useEffect, useRef, type CSSProperties } from 'react'
import { calm, clamp, ease, ramp, show, useTrack } from '../lib/scroll'
import { Fold } from './Backdrop'

const INK = '#15171c'

/* ---------------------------------------------------------------- hero */

/** Letters share one line length: widen the one under the pointer and its neighbours give way. */
function FitLine({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current!
    const ls = [...el.querySelectorAll<HTMLElement>('i')]
    const cur = ls.map(() => 62)
    let mx = -1, raf = 0
    const t0 = performance.now()
    const mv = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      mx = e.pointerType === 'mouse' && e.clientY > r.top - 160 && e.clientY < r.bottom + 160 ? (e.clientX - r.left) / r.width : -1
    }
    const tick = (n: number) => {
      raf = requestAnimationFrame(tick)
      if (scrollY > innerHeight) return
      const intro = clamp((n - t0 - 250) / 1500)
      const W = ls.map((_, i) => {
        const c = (i + 0.5) / ls.length
        const d = mx < 0 ? 0.12 * Math.sin(n / 1500 + i * 0.7) : Math.exp(-(((c - mx) / 0.14) ** 2)) - 0.28
        return d
      })
      const mean = W.reduce((a, b) => a + b, 0) / W.length
      ls.forEach((l, i) => {
        const k = 1 - (1 - clamp(intro * 1.8 - (i / ls.length) * 0.8)) ** 3
        const goal = 62 + (24 + (W[i] - mean) * 44) * k
        cur[i] += (clamp(goal, 62, 125) - cur[i]) * 0.14
        l.style.fontStretch = `${cur[i].toFixed(1)}%`
        l.style.opacity = String(clamp(k * 2))
      })
    }
    if (calm) { ls.forEach((l) => { l.style.fontStretch = '86%' }); return }
    addEventListener('pointermove', mv, { passive: true })
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); removeEventListener('pointermove', mv) }
  }, [])
  return <span ref={ref} className="fitline" aria-hidden="true">{[...text].map((c, i) => <i key={i}>{c === ' ' ? '\u00a0' : c}</i>)}</span>
}

export function Hero({ go }: { go: (id: string) => void }) {
  return (
    <section id="top" className="hero" data-stops="0">
      <h1 aria-label="Fit the astronaut. Give women the universe.">
        <FitLine text="FIT THE" /><FitLine text="ASTRONAUT" />
        <span className="sub" aria-hidden="true">Give women the universe.</span>
      </h1>
      <div className="hero-foot">
        <p>Equinaut is a two-layer fit system for spacesuits: a pleated liner that re-tunes to the body, inside a modular hard shell.</p>
        <button className="btn" onClick={() => go('lab')}>Turn the ratchet yourself</button>
      </div>
      <button className="cue" onClick={() => go('gap')}>Scroll to begin<i /></button>
    </section>
  )
}

/* ---------------------------------------------------------------- 721 people */

const TOTAL = 721, WOMEN = 102
export function Gap() {
  const cv = useRef<HTMLCanvasElement>(null)
  const a = useRef<HTMLDivElement>(null), b = useRef<HTMLDivElement>(null), c = useRef<HTMLDivElement>(null), d = useRef<HTMLDivElement>(null)
  const prog = useRef(0)
  const ref = useTrack<HTMLElement>((p, enter) => {
    prog.current = p
    cv.current!.dataset.on = enter > 0.5 ? '1' : ''
    show(a.current, p, 0.13, 0.19, 0.27, 0.32); show(b.current, p, 0.35, 0.42, 0.52, 0.57)
    show(c.current, p, 0.6, 0.66, 0.77, 0.81); show(d.current, p, 0.85, 0.91)
  })
  useEffect(() => {
    const el = cv.current!, x = el.getContext('2d')!
    let raf = 0, w = 0, h = 0, last = -1
    // spread the 102 through the crowd, always the same way
    const rnd = (i: number) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s) }
    const order = Array.from({ length: TOTAL }, (_, i) => i).sort((p, q) => rnd(p) - rnd(q))
    const rank = new Array<number>(TOTAL)
    order.forEach((id, i) => { rank[id] = i })
    const size = () => { const q = Math.min(devicePixelRatio, 2); w = innerWidth; h = innerHeight; el.width = w * q; el.height = h * q; x.setTransform(q, 0, 0, q, 0, 0); last = -1 }
    const draw = () => {
      raf = requestAnimationFrame(draw)
      if (!el.dataset.on) return
      const p = prog.current
      if (Math.abs(p - last) < 1e-5 && (calm || p > 0.33)) return
      last = p
      x.clearRect(0, 0, w, h)
      const tall = w < h * 0.9
      const cols = tall ? 23 : 43, rows = Math.ceil(TOTAL / cols)
      const area = tall ? { x: w * 0.08, y: h * 0.44, w: w * 0.84 } : { x: w * 0.42, y: 0, w: w * 0.52 }
      const g = Math.min(area.w / cols, (tall ? h * 0.48 : h * 0.72) / rows)
      const gx = area.x + (area.w - g * cols) / 2, gy = tall ? area.y : (h - g * rows) / 2 + 20
      const wc = tall ? 17 : 17, time = performance.now() / 1000
      for (let i = 0; i < TOTAL; i++) {
        const isW = rank[i] < WOMEN
        const s = rnd(i + 900)
        const k = ease(ramp(p, 0.1 + s * 0.05, 0.19 + s * 0.05))
        const sx = rnd(i + 40) * w, sy = (rnd(i + 71) * 1.3 - 0.15) * h + Math.sin(time * 0.3 + i) * 5 * (1 - k)
        let X = sx + (gx + (i % cols + 0.5) * g - sx) * k
        let Y = sy + (gy + (Math.floor(i / cols) + 0.5) * g - sy) * k
        const hot = ease(ramp(p, 0.33 + s * 0.05, 0.4 + s * 0.05))
        const m = ease(ramp(p, 0.57 + s * 0.06, 0.68 + s * 0.06))
        let r = (0.9 + s) * (1 - k) + g * 0.3 * k, al = 0.35 + 0.5 * s * (1 - k) + 0.35 * k
        if (isW) {
          // the 102 step forward into their own block
          const n = rank[i], big = g * (tall ? 1.25 : 2.1)
          const tx = area.x + (area.w - big * wc) / 2 + (n % wc + 0.5) * big, ty = (tall ? area.y + h * 0.05 : h / 2 - big * 3) + (Math.floor(n / wc) + 0.5) * big
          X += (tx - X) * m; Y += (ty - Y) * m
          r += (big * 0.33 - r) * m
          x.fillStyle = `rgb(${238 + 2 * hot},${240 - 160 * hot},${246 - 216 * hot})`
          al += (1 - al) * hot
        } else { x.fillStyle = '#eef0f6'; al *= 1 - 0.62 * hot; al *= 1 - m * 0.86 }
        al *= 1 - ramp(p, 0.8, 0.86)
        x.globalAlpha = al
        x.beginPath(); x.arc(X, Y, Math.max(0.4, r), 0, 7); x.fill()
      }
    }
    size(); draw(); addEventListener('resize', size)
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size) }
  }, [])
  return (
    <section id="gap" ref={ref} className="pin" style={{ height: '560vh' }} data-stops="0.25 0.47 0.765 0.96">
      <Fold bg={INK} dark />
      <div className="stick over">
        <canvas ref={cv} className="fill" aria-hidden="true" />
        <div className="say" ref={a}><h2>721 people have flown in space.</h2><p>Every dot here is one of them, counted by NASA in March 2025.</p></div>
        <div className="say" ref={b}><h2>102 of them are women.</h2><p>The first flew on 16 June 1963. More than sixty years later, women are still about one in seven.</p></div>
        <div className="say" ref={c}><h2>Access was one barrier. Fit is another.</h2><p>Opportunity, funding and training all hold the number down. A case in 2019 exposed one more: the suit itself.</p></div>
        <div className="shares" ref={d}>
          <h2>The share is climbing. The suits have to keep up.</h2>
          <ol>
            {[['2001', 9.1, '9.1%', '37 of 406 travellers'], ['2019', 12, 'About 12%', 'The year of the first all-female spacewalk'], ['Today', 14.5, '14–15%', 'Over half of the women flown since 2020 were paying passengers or guests on Blue Origin’s suborbital rocket']].map(([y, v, l, n]) => (
              <li key={y as string}><b>{l}</b><i style={{ '--v': v } as CSSProperties} /><span>{y}</span><small>{n}</small></li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------- 2019 */

function Torso({ label, state }: { label: string; state?: 'ready' | 'late' | 'cut' }) {
  return (
    <svg viewBox="0 0 200 220" className={`torso ${state ?? ''}`} role="img" aria-label={`${label} torso${state === 'cut' ? ', no longer made' : ''}`}>
      <path d="M72 22h56l10 16 34 12q14 6 14 22v26q0 12-10 14-18 4-18 24v52q0 8-8 8H50q-8 0-8-8v-52q0-20-18-24-10-2-10-14V72q0-16 14-22l34-12Z" />
      <ellipse cx="100" cy="24" rx="30" ry="9" /><ellipse cx="22" cy="84" rx="9" ry="25" /><ellipse cx="178" cy="84" rx="9" ry="25" /><path d="M42 182h116" />
      <text x="100" y="135">{label}</text>
      {state === 'cut' && <path className="strike" d="M20 205 180 18" />}
    </svg>
  )
}

export function Walk() {
  const tape = useRef<HTMLDivElement>(null), hand = useRef<SVGLineElement>(null), arc = useRef<SVGCircleElement>(null), hrs = useRef<HTMLElement>(null), bar = useRef<HTMLElement>(null)
  const ref = useTrack<HTMLElement>((p) => {
    const el = tape.current!
    const q = ramp(p, 0.04, 0.97)
    el.style.transform = `translate3d(${-q * (el.scrollWidth - innerWidth)}px,0,0)`
    el.querySelectorAll<HTMLElement>('[data-z]').forEach((n) => { n.style.transform = calm ? '' : `translate3d(${(n.parentElement!.offsetLeft / el.scrollWidth - q) * Number(n.dataset.z) * innerWidth}px,0,0)` })
    const t = ease(ramp(p, 0.36, 0.5))
    hand.current!.style.transform = `rotate(${t * 360}deg)`
    arc.current!.style.strokeDashoffset = String(1 - t)
    hrs.current!.textContent = String(Math.round(t * 12))
    bar.current!.style.width = `${ramp(p, 0.8, 0.94) * 100}%`
  })
  return (
    <section id="walk" ref={ref} className="pin" style={{ height: '620vh' }} data-stops="0 0.291 0.505 0.719 0.98">
      <div className="stick">
        <div className="tape" ref={tape}>
          <article className="wide"><span className="ghost" data-z="0.5" aria-hidden="true">2019</span>
            <div><h2>March 2019. One spacewalk, two astronauts, one torso ready.</h2>
              <p>NASA had scheduled Christina Koch and Anne McClain for the first all-female spacewalk.</p></div></article>
          <article><div className="pair"><Torso label="M" state="ready" /><Torso label="M" state="late" /></div>
            <div><h3>Both needed a medium</h3><p>McClain had trained in medium and large. Her first spacewalk convinced her that medium was the better fit. Only one medium torso could be made ready in time, and it went to Koch.</p></div></article>
          <article><div className="clock">
            <svg viewBox="0 0 220 220" aria-hidden="true"><circle cx="110" cy="110" r="96" /><circle ref={arc} className="arc" cx="110" cy="110" r="96" pathLength="1" />
              {Array.from({ length: 12 }, (_, i) => <line key={i} x1="110" y1="22" x2="110" y2="32" transform={`rotate(${i * 30} 110 110)`} />)}
              <line ref={hand} className="hand" x1="110" y1="110" x2="110" y2="34" /></svg>
            <p><b ref={hrs}>0</b>hours</p></div>
            <div><h3>About 12 hours to swap a torso</h3><p>There wasn’t time. The second place on the walk went to a male colleague.</p></div></article>
          <article className="wide"><span className="ghost" data-z="0.4" aria-hidden="true">October</span>
            <div><h3>The walk happened on 18 October 2019</h3><p>Koch and Jessica Meir made it, almost seven months after the original date. It is easy to call that bad luck. The size chart says otherwise.</p></div></article>
          <article className="wide last"><div className="rack"><Torso label="S" state="cut" /><Torso label="M" /><Torso label="L" /><Torso label="XL" /></div>
            <div><h3>Three sizes left, and the smallest were cut</h3><p>The station keeps medium, large and extra large hard torsos. Smaller ones were dropped to save cost. NASA’s Inspector General had warned in 2017 that the range was too narrow for some astronauts.</p>
              <div className="range" role="img" aria-label="The current EMU upper torso fits from the 40th percentile woman to the 95th percentile man">
                <div><i ref={bar} /></div><p><span>40th percentile woman</span><span>95th percentile man</span></p>
              </div>
              <p className="fine">Who the current upper torso fits. Smaller than the 40th percentile woman, and there is no torso for you.</p></div></article>
        </div>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------- drift */

export function Drift() {
  const a = useRef<HTMLDivElement>(null), b = useRef<HTMLDivElement>(null), one = useRef<HTMLElement>(null), ten = useRef<HTMLElement>(null)
  const ref = useTrack<HTMLElement>((p) => {
    show(a.current, p, 0.08, 0.2, 0.42, 0.52); show(b.current, p, 0.55, 0.65)
    one.current!.style.transform = `scaleX(${ease(ramp(p, 0.6, 0.68))})`
    for (let i = 0; i < 10; i++) (ten.current!.children[i] as HTMLElement).style.transform = `scaleX(${ease(ramp(p, 0.68 + i * 0.018, 0.74 + i * 0.018))})`
  })
  return (
    <section id="drift" ref={ref} className="pin" style={{ height: '360vh' }} data-stops="0.3 0.95">
      <div className="stick over">
        <div className="mid" ref={a}><h2 className="huge">Bodies change in orbit. Hard shells don’t.</h2><p>A suit fitted on the ground starts to drift away from the person wearing it once the mission begins.</p></div>
        <div className="tenx" ref={b}>
          <h2>Bodies differ ten times more than any one body drifts</h2>
          <div className="bars">
            <p>One body, over a mission</p><i ref={one} className="one" />
            <p>Smallest to largest crew member</p><span ref={ten as never} className="ten">{Array.from({ length: 10 }, (_, i) => <i key={i} />)}</span>
          </div>
          <p>That ratio comes from our geometric model, and it ruled out a stretchy liner on its own. So Equinaut splits the job in two.</p>
        </div>
      </div>
    </section>
  )
}

