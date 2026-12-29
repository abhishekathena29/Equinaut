import { useEffect, useRef, useState } from 'react'
import { calm, go, goTo, realResize, refresh, setCues, startScroll, step, type Cue } from './lib/scroll'
import { Mark } from './lib/ui'
import { Backdrop } from './sections/Backdrop'
import { Business, Proof, Route, Team } from './sections/Close'
import { Lab, Layers, Sizes } from './sections/Design'
import { Drift, Gap, Hero, Walk } from './sections/Story'
import { input, Stage } from './three/stage'

const NAV: [string, string][] = [['gap', 'Problem'], ['layers', 'Design'], ['lab', 'Try it'], ['prototype', 'Prototype'], ['market', 'Business'], ['route', 'Route'], ['people', 'Team']]

/** Where everything in the 3D world is at each point of the story. Last value: overrides for phones. */
const CUES: Cue[] = [
  ['top', 0, 0, { sx: 0.58, sy: 0.0, ss: 0.94, ry: -0.42, rx: 0.1, rz: -0.42, bub: 1, dark: 0, limb: 1 }, { sx: 0.08, sy: 0.1, ss: 0.9 }],
  ['gap', 0, -0.35, { sx: 0.12, sy: 0.12, ss: 0.92, ry: 0.5, rz: 0.1, bub: 0.6 }],
  ['gap', 0, 0.1, { sx: 0.0, sy: 0.5, ss: 0.62, ry: 1.5, rz: 0.6, bub: 0, dark: 1, star: 0.5 }],
  ['gap', 0.14, 0, { sx: 0.9, sy: 2.5, ss: 0.4, ry: 2.6, star: 0.35 }],
  ['gap', 0.97, 0, { sx: 1.7, sy: 0.3, ss: 0.5, ry: 2.4, rz: 0.5, star: 0.9 }],
  ['walk', 0.06, 0, { sx: 0.62, sy: 0.1, ss: 0.62, ry: -0.5, rz: 0.3 }, { sx: 0.45, sy: 0.6, ss: 0.6 }],
  ['walk', 0.2, 0, { sx: -1.5, sy: 0.3, ry: -1.4, rz: 0.8 }],
  ['walk', 0.21, 0, { sy: 3 }],
  ['walk', 0.94, 0, { ey: -1.6, sx: 0.7, sy: 3 }],
  ['walk', 1, 0, { ey: -1.35 }],
  ['drift', 0.2, 0, { ey: -0.42, ex0: 0.15, es: 3.4, sx: 0.76, sy: 0.22, ss: 0.36, ry: -0.6, rz: 0.5 }, { ey: -0.5, sx: 0.5, sy: -0.24, ss: 0.5 }],
  ['drift', 0.5, 0, { sx: 0.8, sy: 0.34, ss: 0.32, rz: 0.9, ry: -1.2 }, { sx: 0.3, sy: -0.1 }],
  ['drift', 0.62, 0, { ey: -0.72, sx: 0.3, sy: 1.9, rz: 1.2 }, { ey: -0.95 }],
  ['drift', 1, 0, { ey: -0.8 }, { ey: -1 }],
  ['layers', 0, 0, { ey: -1.6, sx: 0, sy: 1.7, ss: 1.0, ry: 0.2, rz: 0, rx: 0.05, star: 0.6 }],
  ['layers', 0.09, 0, { ey: -2, sx: 0, sy: 0.3, ss: 0.62, ry: 0.0 }, { ss: 1 }],
  ['layers', 0.24, 0, { limb: 0, sx: 0.42, sy: -0.12, ss: 1.45, ry: -0.5, star: 0.35 }, { sx: 0, sy: 0.5, ss: 1.15 }],
  ['layers', 0.37, 0, { ry: -0.15 }],
  ['layers', 0.47, 0, { fr: 1, sx: -0.42, sy: -0.12, ss: 1.6, ry: 0.45 }, { sx: 0, sy: 0.5, ss: 1.15 }],
  ['layers', 0.6, 0, { ry: 0.25 }],
  ['layers', 0.7, 0, { sx: 0.56, sy: -0.24, ss: 2.35, ry: -0.2, rx: 0.08 }, { sx: 0, sy: 0.4, ss: 2 }],
  ['layers', 0.79, 0, { ss: 2.5, ry: -0.05 }, { ss: 2.1 }],
  ['layers', 0.92, 0, { ex: 1, fr: 0, sx: 0.16, sy: -0.2, ss: 0.88, ry: 1.0, rx: 0.16 }, { sx: -0.14, sy: -0.16, ss: 1, ry: 0.72 }],
  ['layers', 1, 0, { ry: 1.12 }, { ry: 0.8 }],
  ['lab', 0.12, 0, { sy: 1.9, ry: 1.6, star: 0.1, by: -1.9, bex: 1, dark: 0.6 }],
  ['lab', 0.3, 0, { sy: 3, by: -0.42, bx: 0.06, bex: 1, bry: -0.75, dark: 0, star: 0 }, { bx: 0, by: -0.15 }],
  ['lab', 0.55, 0, { bex: 0, bx: 0.06, by: -0.27, bry: -0.36, brx: 0.66 }, { bx: 0, by: -0.07 }],
  ['lab', 0.95, 0, { bry: -0.3 }],
  ['lab', 1, 1, { by: 2.3, bry: 0.1 }],
  ['sizes', 0, 0.4, { by: 3, dark: 0 }],
  ['proof', 0, 0.2, { dark: 1, star: 0.5, by: -3 }],
  ['risks', 0, 0, { star: 0.5 }],
  ['business', 0, 0.1, { star: 0, my: -3 }],
  ['route', 0, -0.1, { my: -2, ms: 2.4 }],
  ['route', 0.2, 0, { my: -0.86, mx: 0.35, ms: 2.4, star: 0.8, dark: 1 }],
  ['route', 1, 0, { my: -1.08, mx: 0.5, ms: 2.4 }, { my: -1.4 }],
  ['people', 0, 0.1, { my: -1.6, mx: 0.2, sx: 0.0, sy: -2.3, ss: 0.9 }],
  ['final', 0, -0.4, { my: -1.1, ms: 2.4, mx: 0, sx: -0.1, sy: -2.1, ry: -1.2, rz: -0.3, fr: 0, ex: 0, limb: 1, rx: 0.1 }],
  ['final', 1, 0, { my: -0.82, ms: 2.4, sx: 0.0, sy: 0.48, ss: 0.55, ry: -0.35, rz: -0.36, star: 1 }, { sy: 0.44, ss: 0.8, my: -1.02 }],
]

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const knob = useRef<HTMLDivElement>(null)
  const labels = useRef<HTMLElement[]>([])
  const bar = useRef<HTMLElement>(null)
  const [open, setOpen] = useState(false)
  const [here, setHere] = useState('')
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let stage: Stage | null = null
    let stop = () => {}
    let dead = false
    input.calm = calm
    const boot = async () => {
      await document.fonts.load("700 40px 'Sora Variable'").catch(() => null)
      if (dead) return
      try {
        stage = new Stage(canvas.current!)
        stage.knobEl = knob.current
        stage.labels = labels.current
      } catch (e) {
        console.warn('3D is unavailable, showing still renders instead', e)
        document.documentElement.classList.add('no-gl')
      }
      setCues(CUES)
      let n = 0
      stop = startScroll((dt) => {
        if (!document.hidden) stage?.render(dt)
        bar.current!.style.transform = `scaleX(${scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)})`
        if (++n % 12 === 0) {
          let cur = ''
          for (const [id] of NAV) if (document.getElementById(id)!.getBoundingClientRect().top < innerHeight * 0.5) cur = id
          setHere(cur)
        }
        if (n === 3) { setReady(true); (window as never as { __ready: boolean }).__ready = true }
      })
      Object.assign(window, { __stage: stage })
    }
    void boot()
    const rs = () => { if (realResize()) { refresh(); stage?.resize() } }
    const mv = (e: PointerEvent) => { if (e.pointerType === 'mouse' && !calm) { input.mx = (e.clientX / innerWidth) * 2 - 1; input.my = (e.clientY / innerHeight) * 2 - 1 } }
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey || t.closest('input,select,textarea,[role=slider]')) return
      if (['ArrowRight', 'PageDown', 'ArrowDown'].includes(e.key) || (e.key === ' ' && !t.closest('button,a,summary'))) { e.preventDefault(); step(e.shiftKey ? -1 : 1) }
      if (['ArrowLeft', 'PageUp', 'ArrowUp'].includes(e.key)) { e.preventDefault(); step(-1) }
    }
    addEventListener('resize', rs); addEventListener('pointermove', mv, { passive: true }); addEventListener('keydown', key)
    void document.fonts.ready.then(refresh)
    return () => { dead = true; stop(); removeEventListener('resize', rs); removeEventListener('pointermove', mv); removeEventListener('keydown', key) }
  }, [])

  const jump = (id: string) => { setOpen(false); goTo(id) }
  return (
    <div className={ready ? 'app ready' : 'app'}>
      <Backdrop />
      <canvas ref={canvas} className="stage" aria-hidden="true" />
      <header className={open ? 'open' : ''}>
        <button className="brand" onClick={() => go(0)} aria-label="Equinaut, back to the start"><Mark size={42} /><span>equinaut</span></button>
        <button className="menu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
        <nav>{NAV.map(([id, n]) => <button key={id} aria-current={here === id || undefined} onClick={() => jump(id)}>{n}</button>)}</nav>
        <i ref={bar} className="progress" />
      </header>
      <main>
        <Hero go={jump} /><Gap /><Walk /><Drift /><Layers labels={labels} /><Lab knob={knob} /><Sizes /><Proof /><Business /><Route /><Team top={() => go(0)} />
      </main>
    </div>
  )
}
