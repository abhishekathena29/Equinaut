import { useEffect, useRef } from 'react'
import { calm, clamp, ease, ramp } from '../lib/scroll'
import { input } from '../three/stage'

const N = 18
/** The world behind the astronaut is itself a pleated sheet: every change of scene unfolds across it. */
export function Backdrop() {
  const base = useRef<HTMLDivElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let folds: { top: number; h: number; bg: string; dark: boolean; prev: HTMLElement | null }[] = []
    const measure = () => {
      folds = [...document.querySelectorAll<HTMLElement>('.fold')].map((el) => {
        const r = el.getBoundingClientRect()
        return { top: r.top + scrollY, h: r.height, bg: el.dataset.bg!, dark: el.dataset.dark === '1', prev: el.closest('section')!.previousElementSibling as HTMLElement | null }
      })
      last = -1
    }
    let last = -1, raf = 0, key = ''
    const strips = [...wrap.current!.children] as HTMLElement[]
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const y = input.scroll
      if (y === last) return
      last = y
      let bg = '#e6e6e9', dark = false, next = bg, p = 0
      for (const f of folds) {
        const q = clamp((y + innerHeight - f.top) / f.h)
        const k = ramp(q, 0.36, 0.95)
        if (f.prev) f.prev.style.setProperty('--leave', String(1 - ramp(q, 0.34, 0.62)))
        if (k >= 1) { bg = next = f.bg; dark = f.dark; p = 0 } else if (k > 0) { next = f.bg; p = k; if (k > 0.5) dark = f.dark; break }
      }
      base.current!.style.backgroundColor = bg
      wrap.current!.style.visibility = p > 0 ? 'visible' : 'hidden'
      if (p > 0) {
        if (key !== next) { wrap.current!.style.setProperty('--next', next); key = next }
        if (calm) { wrap.current!.style.opacity = String(p) }
        strips.forEach((s, i) => {
          const d = Math.abs(i - (N - 1) / 2) / N
          const k = calm ? 1 : ease(ramp(p, d * 0.55, 0.6 + d * 0.8))
          s.style.transform = `scaleX(${k * 1.012})`
          ;(s.firstChild as HTMLElement).style.opacity = String((1 - k) ** 0.8)
        })
      }
      document.documentElement.classList.toggle('dark', dark)
      document.documentElement.style.setProperty('--under', p > 0 && p < 1 ? 'transparent' : bg)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(document.body)
    tick()
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [])
  return (
    <div className="backdrop" aria-hidden="true">
      <div className="base" ref={base} />
      <div className="sheet" ref={wrap}>
        {Array.from({ length: N }, (_, i) => <div key={i} style={{ transformOrigin: i % 2 ? '0 50%' : '100% 50%' }}><i className={i % 2 ? 'o' : 'p'} /></div>)}
      </div>
    </div>
  )
}
export const Fold = ({ bg, dark }: { bg: string; dark?: boolean }) => <div className="fold" data-bg={bg} data-dark={dark ? 1 : 0} aria-hidden="true" />
