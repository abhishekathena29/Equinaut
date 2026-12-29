import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { calm, clamp, ease, ramp, useTrack } from './scroll'

export function Mark({ size = 40 }: { size?: number }) {
  return (
    <svg className="mark" viewBox="236 300 484 424" width={size} height={(size * 424) / 484} aria-hidden="true">
      <mask id="e"><rect x="200" y="280" width="560" height="460" fill="#fff" /><rect x="409" y="373" width="173" height="66" rx="33" /><path d="M476 471H640V498H476a13.500 13.500 0 0 1 0-27Z" /></mask>
      <circle cx="478" cy="443" r="141.500" fill="currentColor" mask="url(#e)" />
      <g className="fan">
        <path fill="#ffa284" d="M332 528 236 583l82 58 53-66q-24-21-39-47Z" /><path fill="#f0501e" d="m371 575-53 66 56 61 41-102q-24-10-44-25Z" />
        <path fill="#ffa284" d="M415 600l-41 102 64-6 13-86q-19-3-36-10Z" /><path fill="#f0501e" d="m451 610-13 86 40 26V612q-14 0-27-2Z" />
        <path fill="#ffa284" d="M478 612v110l40-26-13-86q-13 2-27 2Z" /><path fill="#f0501e" d="m505 610 13 86 65 6-42-102q-17 7-36 10Z" />
        <path fill="#ffa284" d="m541 600 42 102 56-61-54-66q-20 15-44 25Z" /><path fill="#f0501e" d="m585 575 54 66 80-58-95-55q-15 26-39 47Z" />
      </g>
    </svg>
  )
}

/** Headline whose letters start folded (narrow) and open to full width as they scroll in. */
export function Unfold({ children, as: Tag = 'h2', className = '', from = 62, to = 100, id }: { children: string; as?: 'h1' | 'h2' | 'h3' | 'p'; className?: string; from?: number; to?: number; id?: string }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current!
    if (calm) { el.style.setProperty('--w', String(to)); return }
    let raf = 0
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      const t0 = performance.now()
      const run = (n: number) => {
        const t = clamp((n - t0) / 1300), k = 1 - (1 - t) ** 4
        el.style.setProperty('--w', String(from + (to - from) * k))
        el.style.setProperty('--o', String(clamp(t * 4)))
        if (t < 1) raf = requestAnimationFrame(run)
      }
      raf = requestAnimationFrame(run)
    }, { rootMargin: '0px 0px -12% 0px' })
    io.observe(el)
    return () => { io.disconnect(); cancelAnimationFrame(raf) }
  }, [from, to])
  return <Tag ref={ref as never} id={id} className={`unfold ${className}`} style={{ '--w': from, '--o': calm ? 1 : 0 } as CSSProperties}>{children}</Tag>
}

export function Rise({ children, className = '', delay = 0, as: Tag = 'div' }: { children: ReactNode; className?: string; delay?: number; as?: 'div' | 'li' | 'p' | 'article' }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current!
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add('in'); io.disconnect() } }, { rootMargin: '0px 0px -10% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return <Tag ref={ref as never} className={`rise ${className}`} style={{ transitionDelay: `${delay}ms` }}>{children}</Tag>
}

/** A render cut into pleats that open flat as it scrolls into view. */
export function PleatImage({ src, alt, caption, ratio, className = '', speed = 1 }: { src: string; alt: string; caption?: string; ratio: number; className?: string; speed?: number }) {
  const N = 12
  const strips = useRef<HTMLDivElement>(null)
  const ref = useTrack<HTMLElement>((_, seen) => {
    const enter = Math.min(1, seen * speed)
    const kids = strips.current!.children
    strips.current!.classList.toggle('flat', calm || enter >= 0.86)
    for (let i = 0; i < kids.length; i++) {
      const k = calm ? 1 : ease(ramp(enter, 0.12 + (i / N) * 0.18, 0.62 + (i / N) * 0.22))
      const a = (1 - k) * 78 * (i % 2 ? 1 : -1)
      const el = kids[i] as HTMLElement
      el.style.transform = `translateX(${(1 - k) * (N / 2 - i - 0.5) * 55}%) rotateY(${a}deg)`
      el.style.setProperty('--sh', String((1 - k) * (i % 2 ? 0.75 : 0.25)))
    }
  })
  return (
    <figure ref={ref} className={`pleat-img ${className}`}>
      <div className="strips" ref={strips} role="img" aria-label={alt} style={{ aspectRatio: ratio, '--img': `url(${src})` } as CSSProperties}>
        {Array.from({ length: N }, (_, i) => (
          <div key={i} style={{ left: `${(i / N) * 100}%`, width: `${100 / N + 0.08}%`, backgroundImage: `url(${src})`, backgroundSize: `${N * 100}% 100%`, backgroundPosition: `${(i / (N - 1)) * 100}% 0`, transformOrigin: i % 2 ? '0% 50%' : '100% 50%' }} />
        ))}
      </div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  )
}
