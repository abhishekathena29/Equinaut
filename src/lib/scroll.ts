import gsap from 'gsap'
import Lenis from 'lenis'
import { useEffect, useRef, type RefObject } from 'react'
import { input, REST, type Pose } from '../three/stage'

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const ramp = (x: number, a: number, b: number) => clamp((x - a) / (b - a))
export const ease = (t: number) => t * t * (3 - 2 * t)

interface Track { el: HTMLElement; cb: (p: number, enter: number) => void; top: number; h: number; last: number }
const tracks = new Set<Track>()
let lenis: Lenis | null = null
/** Height of a pinned scene. Stays put on phones while the address bar slides in and out. */
let pinned = innerHeight
export const vh = () => pinned
let sizeW = innerWidth, sizeH = innerHeight
export function realResize() {
  const touch = matchMedia('(pointer: coarse)').matches
  if (touch && innerWidth === sizeW && Math.abs(innerHeight - sizeH) < 160) return false
  sizeW = innerWidth; sizeH = innerHeight
  return true
}

const measure = (t: Track) => { const r = t.el.getBoundingClientRect(); t.top = r.top + scrollY; t.h = r.height; t.last = NaN }

/** cb(p, enter): p is 0..1 while the section is pinned; enter is 0..1 while it comes up from below. */
export function useTrack<T extends HTMLElement>(cb: (p: number, enter: number) => void): RefObject<T | null> {
  const ref = useRef<T>(null)
  const fn = useRef(cb)
  useEffect(() => { fn.current = cb })
  useEffect(() => {
    const t: Track = { el: ref.current!, cb: (p, e) => fn.current(p, e), top: 0, h: 1, last: NaN }
    measure(t); tracks.add(t)
    return () => { tracks.delete(t) }
  }, [])
  return ref
}

/** 3D choreography: [section id, progress through it, extra offset in viewport heights, changes to the pose] */
export type Cue = [string, number, number, Partial<Pose>, Partial<Pose>?]
let cues: Cue[] = []
export function setCues(c: Cue[]) { cues = c; refresh() }

export function refresh() {
  pinned = document.querySelector<HTMLElement>('.stick')?.offsetHeight ?? innerHeight
  tracks.forEach(measure)
  const tall = innerWidth / innerHeight <= 0.9
  let pose: Pose = { ...REST }
  input.keys = cues.map(([id, at, dy, d, m]) => {
    pose = { ...pose, ...d, ...(tall ? m : null) }
    const r = document.getElementById(id)!.getBoundingClientRect()
    return { y: r.top + scrollY + at * Math.max(0, r.height - vh()) + dy * vh(), pose }
  })
}

export function stops() {
  return [...document.querySelectorAll<HTMLElement>('[data-stops]')].flatMap((el) => {
    const r = el.getBoundingClientRect()
    return el.dataset.stops!.split(' ').map((s) => Math.round(r.top + scrollY + Number(s) * Math.max(0, r.height - vh())))
  }).sort((a, b) => a - b)
}
let heading: number | null = null
export function go(y: number, slow = true) {
  heading = y
  if (!lenis || calm) { scrollTo(0, y); heading = null; return }
  const d = Math.abs(y - scrollY) / vh()
  lenis.scrollTo(y, { duration: slow ? clamp(0.9 + d * 0.55, 1.1, 3.4) : 1.2, easing: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2), onComplete: () => { heading = null } })
}
export function step(dir: 1 | -1) {
  const y = heading ?? scrollY
  const s = stops()
  const n = dir > 0 ? s.find((q) => q > y + 8) : s.reverse().find((q) => q < y - 8)
  if (n !== undefined) go(n)
}
export function goTo(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  const first = Number(el.dataset.stops?.split(' ')[0] ?? 0)
  const r = el.getBoundingClientRect()
  go(r.top + scrollY + first * Math.max(0, r.height - vh()))
}

export function startScroll(frame: (dt: number) => void) {
  if (!calm) lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 0.95 })
  const tick = (time: number, delta: number) => {
    lenis?.raf(time * 1000)
    const y = scrollY
    input.scroll = y
    tracks.forEach((t) => {
      if (y === t.last) return
      const near = y + vh() > t.top - vh() && y < t.top + t.h + vh()
      if (!near && !Number.isNaN(t.last)) return
      t.last = y
      t.cb(clamp((y - t.top) / Math.max(1, t.h - vh())), clamp((y + vh() - t.top) / vh()))
    })
    frame(Math.min(0.05, delta / 1000))
  }
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)
  const ro = new ResizeObserver(() => refresh())
  ro.observe(document.body)
  addEventListener('resize', refresh)
  return () => { gsap.ticker.remove(tick); ro.disconnect(); removeEventListener('resize', refresh); lenis?.destroy(); lenis = null }
}

/** Fade + lift for overlays inside pinned scenes. */
export function show(el: HTMLElement | null, p: number, a: number, b: number, c = 2, d = 3, dist = 46) {
  if (!el) return
  const i = ease(ramp(p, a, b)), o = ease(ramp(p, c, d))
  const v = i * (1 - o)
  el.style.opacity = String(v)
  el.style.visibility = v < 0.01 ? 'hidden' : 'visible'
  el.style.transform = calm ? '' : `translate3d(0,${(1 - i) * dist - o * dist}px,0)`
}
