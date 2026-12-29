import gsap from 'gsap'
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as PE, type RefObject } from 'react'
import { calm, clamp, show, useTrack } from '../lib/scroll'
import { Unfold } from '../lib/ui'
import { angleAt, CLOSED, OPEN } from '../three/bench'
import { input, LABELS } from '../three/stage'
import { Fold } from './Backdrop'

/* ---------------------------------------------------------------- two layers */

export function Layers({ labels }: { labels: RefObject<HTMLElement[]> }) {
  const s = useRef<(HTMLDivElement | null)[]>([])
  const grab = useRef<{ x: number; d: number } | null>(null)
  const ref = useTrack<HTMLElement>((p) => {
    const w = [[0.02, 0.07, 0.15, 0.19], [0.21, 0.26, 0.36, 0.4], [0.43, 0.49, 0.6, 0.64], [0.66, 0.71, 0.79, 0.82], [0.88, 0.93, 2, 3]]
    w.forEach((q, i) => show(s.current[i], p, q[0], q[1], q[2], q[3]))
    if (p < 0.8) input.drag = 0
  })
  const down = (e: PE) => { if ((e.target as HTMLElement).closest('a,button')) return; grab.current = { x: e.clientX, d: input.drag } }
  useEffect(() => {
    const mv = (e: PointerEvent) => { if (grab.current) input.drag = clamp(grab.current.d + (e.clientX - grab.current.x) * 0.005, -2.4, 2.4) }
    const up = () => { grab.current = null }
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up)
    return () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up) }
  }, [])
  return (
    <section id="layers" ref={ref} className="pin" style={{ height: '760vh' }} data-stops="0.11 0.31 0.54 0.75 1" onPointerDown={down}>
      <div className="stick over">
        <div className="mid low" ref={(e) => { s.current[0] = e }}><h2 className="huge">Two layers, for two kinds of misfit</h2></div>

        <div className="side left" ref={(e) => { s.current[1] = e }}>
          <h2>The shell handles the difference between people</h2>
          <p>Torso shell, bearings and arms are modular. Swap a shoulder insert and the same shell changes its shoulder spacing, so fewer hard sizes cover more bodies.</p>
          <dl className="spec">
            <div><dt>Shoulder spacing</dt><dd>10 or 11 in</dd></div><div><dt>Shoulder bearing</dt><dd>9 in</dd></div>
            <div><dt>Waist bearing</dt><dd>15 in</dd></div><div><dt>Neck ring</dt><dd>10 in</dd></div>
          </dl>
          <p className="fine">Real-suit sizes, taken from NASA’s Z-2 suit and its successor.</p>
        </div>

        <div className="side right" ref={(e) => { s.current[2] = e }}>
          <h2>The liner handles the change within one person</h2>
          <p>Pleats store extra fabric. Pull them and they lengthen, release them and they gather back. Some children’s clothes grow with the child this way.</p>
          <p>The liner takes up the small gaps and spreads contact over the chest and shoulders. It stays out of the load path: the restraint layer still carries the suit’s pressure, around 29.6 kPa (4.3 psi).</p>
          <dl className="spec"><div><dt>Pleats round the chest</dt><dd>36</dd></div><div><dt>Extra length, 60° to 120° fold</dt><dd>+73%</dd></div></dl>
        </div>

        <div className="side left" ref={(e) => { s.current[3] = e }}>
          <h2>One dial re-tunes it, click by click</h2>
          <p>A lace runs from the dial across the pleats, like the ones on ski boots and climbing gear. No electronics, no tools, and a crew member can see its state at a glance.</p>
          <p>The orbit-ready mechanism is still our biggest open question. This is the direction we’re testing.</p>
        </div>

        <div className="exploded" ref={(e) => { s.current[4] = e }}>
          <h2>Every part, ready to print</h2>
          <p>28 numbered parts at one-third scale. Each fits a 180 mm printer bed.</p>
          <p className="fine hint">Drag to turn it</p>
        </div>
        <div className="labels" aria-hidden="true">{LABELS.map(([k, n], i) => <span key={k} ref={(e) => { if (e) labels.current[i] = e }}><i />{n}</span>)}</div>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------- the ratchet */

let ac: AudioContext | null = null
function clickSound(freq = 2100, vol = 0.16) {
  try {
    ac ??= new AudioContext()
    if (ac.state === 'suspended') void ac.resume()
    const t = ac.currentTime, n = ac.createBufferSource(), b = ac.createBuffer(1, 900, ac.sampleRate), d = b.getChannelData(0)
    for (let i = 0; i < 900; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 90)
    const f = ac.createBiquadFilter(), g = ac.createGain()
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.6; g.gain.value = vol * 5
    n.buffer = b; n.connect(f).connect(g).connect(ac.destination); n.start(t)
  } catch { /* sound is a bonus */ }
}
const MAX = 48, STEP = (Math.PI * 2) / 24

export function Lab({ knob }: { knob: RefObject<HTMLDivElement | null> }) {
  const [clicks, setClicks] = useState(0)
  const n = useRef(0), acc = useRef(0), ang = useRef<number | null>(null), busy = useRef(false)
  const anim = useRef({ mm: OPEN, turn: 0, free: 0, pull: 0 })
  const push = () => { const a = anim.current; input.fold = angleAt(a.mm); input.turn = a.turn; input.free = a.free; input.pull = a.pull }
  const set = useCallback((v: number) => {
    const k = clamp(v, 0, MAX)
    if (k === n.current || busy.current) return
    n.current = k; setClicks(k); clickSound(1900 + (k % 2) * 300)
    gsap.to(anim.current, { mm: OPEN - ((OPEN - CLOSED) * k) / MAX, turn: k * STEP, duration: calm ? 0 : 0.16, ease: 'back.out(2.2)', overwrite: true, onUpdate: push, onComplete: push })
  }, [])
  const release = useCallback(() => {
    if (!n.current || busy.current) return
    busy.current = true; n.current = 0; acc.current = 0; setClicks(0); clickSound(700, 0.3)
    gsap.killTweensOf(anim.current)
    gsap.timeline({ onUpdate: push, onComplete: () => { busy.current = false; push() } })
      .to(anim.current, { pull: 1, duration: calm ? 0 : 0.16, ease: 'power2.out' })
      .to(anim.current, { mm: OPEN, duration: calm ? 0 : 1.1, ease: 'elastic.out(1,0.42)' })
      .to(anim.current, { free: '+=6', duration: calm ? 0 : 0.7, ease: 'power3.out' }, '<')
      .to(anim.current, { pull: 0, duration: calm ? 0 : 0.2, ease: 'power2.in' }, '-=0.25')
  }, [])
  const turnFrom = (e: PE<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); return Math.atan2((e.clientY - r.top - r.height / 2) * 1.5, e.clientX - r.left - r.width / 2) }
  const mv = (e: PE<HTMLDivElement>) => {
    if (ang.current === null) return
    const a = turnFrom(e)
    let d = a - ang.current
    if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2
    ang.current = a
    acc.current = Math.max(0, acc.current + d) // a ratchet only holds one way
    while (acc.current >= STEP) { acc.current -= STEP; set(n.current + 1) }
  }
  const key = (e: KeyboardEvent) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); set(n.current + 1) }
    if (e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); release() }
  }
  const mm = OPEN - ((OPEN - CLOSED) * clicks) / MAX, deg = angleAt(mm)
  const stick = useRef<HTMLDivElement>(null)
  const ref = useTrack<HTMLElement>((p) => { stick.current!.classList.toggle('live', p > 0.42 && p < 0.99) })
  return (
    <section id="lab" ref={ref} className="pin" style={{ height: '330vh' }} data-stops="0.72">
      <Fold bg="#e6e6e9" />
      <div className="stick over lab" ref={stick}>
        <div className="lab-head"><Unfold>Turn the knob. Feel the fit close in.</Unfold>
          <p>This is our full-size test bench. Drag the orange knob clockwise: 24 teeth, one click every 15°, and the pleats fold up. Pull it free and they spring back.</p></div>
        <div ref={knob} className="knob" role="slider" tabIndex={0} aria-label="Ratchet knob" aria-valuemin={0} aria-valuemax={MAX} aria-valuenow={clicks} aria-valuetext={`${clicks} clicks, pleats at ${Math.round(deg)} degrees`}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); ang.current = turnFrom(e) }} onPointerMove={mv} onPointerUp={() => { ang.current = null }} onPointerCancel={() => { ang.current = null }} onKeyDown={key}>
          <svg viewBox="0 0 100 100" aria-hidden="true"><path d="M14 34A40 40 0 0 1 80 23" pathLength="1" /><path d="m70 22 11 2-3-11" /></svg>
        </div>
        <div className="lab-foot">
          <dl><div><dt>Clicks</dt><dd>{clicks}<small> of {MAX}</small></dd></div><div><dt>Fold angle</dt><dd>{deg.toFixed(0)}°</dd></div><div><dt>Pleat length</dt><dd>{mm.toFixed(1)}<small> mm</small></dd></div><div><dt>Lace wound in</dt><dd>{(clicks * 1.83).toFixed(1)}<small> mm</small></dd></div></dl>
          <div className="btns"><button className="btn" onClick={() => set(n.current + 1)} disabled={clicks === MAX}>One click tighter</button><button className="btn ghosty" onClick={release} disabled={!clicks}>Pull to free</button></div>
        </div>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------- three bodies */

const BODIES = [
  { k: 'Small', chest: 81, deg: 79, pitch: 24.4, depth: 14.8, pad: 19, padT: 'About 19 mm' },
  { k: 'Medium', chest: 88, deg: 86, pitch: 26.2, depth: 14.0, pad: 8, padT: 'About 8 mm' },
  { k: 'Large', chest: 94, deg: 93, pitch: 27.8, depth: 13.3, pad: 0, padT: 'None (baseline)' },
]
const START = { chest: 88, pitch: 26.2, depth: 14, pad: 8 }
export function Sizes() {
  const [i, setI] = useState(1)
  const now = useRef({ ...START })
  const [v, setV] = useState(START)
  useEffect(() => {
    const b = BODIES[i]
    const tw = gsap.to(now.current, { chest: b.chest, pitch: b.pitch, depth: b.depth, pad: b.pad, duration: calm ? 0 : 0.9, ease: 'elastic.out(1,0.6)', onUpdate: () => setV({ ...now.current }), onComplete: () => setV({ ...now.current }) })
    return () => { tw.kill() }
  }, [i])
  // plan view, millimetres at full scale: 36 pleats sit between the body and a shell sized for the large
  const P = 36, outer = (27.8 * P) / (2 * Math.PI) + 13.3 / 2 + 8
  const mid = (v.pitch * P) / (2 * Math.PI)
  const pt = (r: number, a: number) => `${(Math.cos(a) * r * 1.12).toFixed(2)},${(Math.sin(a) * r * 0.88).toFixed(2)}`
  const zig = Array.from({ length: P * 2 }, (_, k) => pt(mid + (k % 2 ? 1 : -1) * (v.depth / 2), (k / (P * 2)) * Math.PI * 2)).join(' ')
  const bodyR = (v.chest * 10) / (2 * Math.PI)
  const b = BODIES[i]
  return (
    <section id="sizes" className="block" data-stops="0">
      <div className="wrap sizes">
        <div className="ring">
          <svg viewBox="-225 -180 450 360" role="img" aria-label={`Plan view of the ${b.k.toLowerCase()} chest with 36 pleats around it`}>
            <ellipse className="sh" rx={outer * 1.12} ry={outer * 0.88} />
            {v.pad > 0.4 && <ellipse className="pad" rx={(outer - 4 - v.pad / 2) * 1.12} ry={(outer - 4 - v.pad / 2) * 0.88} strokeWidth={Math.max(0, v.pad)} />}
            <polygon className="zig" points={zig} />
            <ellipse className="bod" rx={(bodyR - 2) * 1.12} ry={(bodyR - 2) * 0.88} />
            <text y="-4">{Math.round(v.chest)} cm</text><text y="22" className="s">chest</text>
          </svg>
          <p className="key"><span className="k-sh">Hard shell</span><span className="k-pad">Spacer padding</span><span className="k-zig">36 pleats</span></p>
        </div>
        <div>
          <Unfold>Same cloth, three bodies</Unfold>
          <p>All three liners use 36 pleats and the same length of cloth. Only the fold angle changes.</p>
          <div className="seg" role="radiogroup" aria-label="Body size">{BODIES.map((q, k) => <button key={q.k} role="radio" aria-checked={k === i} onClick={() => setI(k)}>{q.k}</button>)}</div>
          <dl className="spec big">
            <div><dt>Fold angle</dt><dd>{b.deg}°</dd></div><div><dt>Pleat pitch</dt><dd>{b.pitch.toFixed(1)} mm</dd></div>
            <div><dt>Pleat depth</dt><dd>{b.depth.toFixed(1)} mm</dd></div><div><dt>Extra padding</dt><dd>{b.padT}</dd></div>
          </dl>
          <p className="fine">The pleats reach every chest size, but their depth barely changes, so smaller bodies also need spacer pads. Padding assumes a round chest and is measured against the large body.</p>
        </div>
      </div>
    </section>
  )
}

