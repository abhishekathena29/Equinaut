import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { buildBench } from './bench'
import { clamp, lerp, smooth } from './geo'
import { buildBubbles, buildEarth, buildMoon, buildStars } from './space'
import { buildSuit, makeMaterials } from './suit'

/** One pose of the whole 3D world. x/y are fractions of the half-viewport. */
export const REST = {
  sx: 0, sy: 0, ss: 1, rx: 0, ry: 0, rz: 0, ex: 0, fr: 0, limb: 1,
  bx: 0, by: -3, bs: 1, bex: 0, bry: -0.5, brx: 0.6,
  ey: -4, ex0: 0, es: 3, mx: 0, my: -4, ms: 3,
  star: 0, bub: 0, dark: 1,
}
export type Pose = typeof REST
export interface Key { y: number; pose: Pose }

/** Shared, mutable inputs written by the DOM side. */
export const input = {
  keys: [] as Key[], scroll: 0, mx: 0, my: 0, calm: false,
  fold: 120, turn: 0, free: 0, pull: 0, drag: 0,
}
export const LABELS: [string, string, [number, number, number]][] = [
  ['helmet', 'Helmet shell', [0, 2.5, 0]], ['visor', 'Visor', [0, 1.72, 0.55]], ['neck', 'Helmet ring, 10 in', [0.5, 1.5, 0]],
  ['front', 'Front shell, with window', [0, 0.02, 0.66]], ['linerF', 'Pleated liner', [0, 0.05, 0.45]], ['body', 'Body form', [0, 0.0, 0]],
  ['insR', 'Shoulder insert', [0.7, 1.28, 0]], ['waist', 'Waist bearing, 15 in', [0, -0.1, 0.7]], ['pack', 'Life-support pack', [0, 1.6, -0.92]],
]

export class Stage {
  private r: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private cam = new THREE.PerspectiveCamera(28, 1, 0.1, 120)
  private mats = makeMaterials()
  private suit = buildSuit(this.mats)
  private bench = buildBench(this.mats)
  private earth; private moon; private stars = buildStars(); private bub = buildBubbles()
  private pivot = new THREE.Group()
  private key = new THREE.DirectionalLight('#ffffff', 3)
  private rim = new THREE.DirectionalLight('#cfe0ff', 2)
  private warm = new THREE.DirectionalLight('#ff7a45', 1)
  private cur: Pose = { ...REST }
  private H = innerHeight; private hw = 1; private hh = 1; private t = 0; private px = 0; private py = 0; private snap = true; private drag = 0
  labels: HTMLElement[] = []
  knobEl: HTMLElement | null = null

  constructor(canvas: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.r.setPixelRatio(Math.min(devicePixelRatio, 1.75))
    this.r.toneMapping = THREE.ACESFilmicToneMapping
    this.r.shadowMap.enabled = true
    const loader = new THREE.TextureLoader()
    this.earth = buildEarth(loader); this.moon = buildMoon(loader)
    this.scene.environment = new THREE.PMREMGenerator(this.r).fromScene(new RoomEnvironment(), 0.03).texture
    this.key.position.set(-5, 7, 7); this.key.castShadow = true
    this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.025; this.key.shadow.radius = 5
    Object.assign(this.key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 26 })
    this.rim.position.set(6, 3, -6); this.warm.position.set(-6, -3, -4)
    this.suit.root.position.y = -0.55
    this.pivot.add(this.suit.root)
    this.scene.add(this.key, this.rim, this.warm, this.pivot, this.bench.root, this.earth.root, this.moon.root, this.stars.root, this.bub.root)
    this.cam.position.z = 13
    this.resize()
  }

  resize() {
    const w = innerWidth, h = this.r.domElement.clientHeight || innerHeight
    this.H = h
    this.r.setSize(w, h, false)
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix()
    this.hh = Math.tan((14 * Math.PI) / 180) * 13; this.hw = this.hh * this.cam.aspect
    this.stars.u.dpr.value = this.r.getPixelRatio()
    this.snap = true
  }
  jump() { this.snap = true }

  private target(): Pose {
    const k = input.keys, y = input.scroll
    if (!k.length) return REST
    if (y <= k[0].y) return k[0].pose
    let i = k.length - 1
    while (i > 0 && k[i].y > y) i--
    if (i === k.length - 1) return k[i].pose
    const t = smooth(k[i].y, k[i + 1].y, y), a = k[i].pose, b = k[i + 1].pose
    const o = { ...a }
    for (const n in o) o[n as keyof Pose] = lerp(a[n as keyof Pose], b[n as keyof Pose], t)
    return o
  }

  render(dt: number) {
    const c = this.cur, g = this.target()
    const f = this.snap ? 1 : 1 - Math.exp(-dt * 9)
    this.snap = false
    for (const n in c) c[n as keyof Pose] += (g[n as keyof Pose] - c[n as keyof Pose]) * f
    if (!input.calm) this.t += dt
    const t = this.t
    this.px += (input.mx - this.px) * (1 - Math.exp(-dt * 4)); this.py += (input.my - this.py) * (1 - Math.exp(-dt * 4))
    this.drag += (input.drag - this.drag) * (1 - Math.exp(-dt * 8))
    const { hw, hh } = this
    const narrow = clamp(this.cam.aspect / 1.35, 0.42, 1)

    /* suit */
    const inView = Math.abs(c.sy) < 2.4 && Math.abs(c.sx) < 2.6
    this.pivot.visible = inView
    if (inView) {
      const s = c.ss * narrow
      this.pivot.scale.setScalar(s)
      this.pivot.position.set(c.sx * hw + this.px * 0.12, c.sy * hh + Math.sin(t * 0.6) * 0.07 * c.limb - this.py * 0.08, 0)
      this.pivot.rotation.set(c.rx + Math.sin(t * 0.43) * 0.03 + this.py * 0.08, c.ry + Math.sin(t * 0.31) * 0.05 + this.px * 0.16 + this.drag, c.rz + Math.sin(t * 0.37) * 0.025 * (c.limb + 0.3))
      let i = 0
      for (const n in this.suit.parts) {
        const p = this.suit.parts[n]
        const e = smooth(0, 1, clamp(c.ex * 1.35 - (i++ % 5) * 0.07))
        p.obj.position.copy(p.off).multiplyScalar(e)
        if (n === 'front') {
          const q = c.fr * (1 - e)
          p.obj.position.x += q * 2.4; p.obj.position.y -= q * q * 4.6; p.obj.position.z += Math.sin(q * Math.PI * 0.5) * 2.2
          p.obj.visible = q < 0.97
          p.obj.rotation.set(q * 0.5, q * 0.7, -q * 0.6)
        }
      }
      const out = 1 - c.limb
      for (const p of this.suit.limbs) {
        p.obj.visible = c.limb > 0.02
        p.obj.position.copy(p.off).multiplyScalar(out * out * 1.4)
        p.obj.scale.setScalar(1 - smooth(0.55, 1, out) * 0.98)
      }
    }
    this.suit.dial.rotation.z = -Math.floor(t * 1.2) * 0.26 * (c.fr > 0.5 ? 1 : 0)

    /* bench */
    const bv = Math.abs(c.by) < 2.2
    this.bench.root.visible = bv
    if (bv) {
      const s = 0.034 * c.bs * clamp(this.cam.aspect / 1.5, 0.36, 1)
      this.bench.root.scale.setScalar(s)
      this.bench.root.position.set(c.bx * hw, c.by * hh, 0)
      this.bench.root.rotation.set(c.brx + this.py * 0.03, c.bry + this.px * 0.05, 0)
      this.bench.fold(input.fold)
      this.bench.explode(c.bex, input.pull)
      this.bench.spin(input.turn, input.free)
      if (this.knobEl) {
        const v = new THREE.Vector3(0, 38, 0).applyMatrix4(this.bench.knob.matrixWorld).project(this.cam)
        this.knobEl.style.transform = `translate(-50%,-50%) translate(${((v.x + 1) / 2) * innerWidth}px,${((1 - v.y) / 2) * this.H}px)`
        this.knobEl.style.width = this.knobEl.style.height = `${(52 * s * this.H) / (2 * hh)}px`
      }
    }

    /* planets */
    const place = (o: THREE.Object3D, x: number, y: number, s: number) => {
      const r = s * Math.max(hw * 0.5, hh * 0.62)
      o.visible = y * hh + r * 1.06 > -hh * 1.6 && y > -9
      // y places the top of the disc, so the horizon sits where the layout wants it
      o.position.set(x * hw, y * hh - r, -r * 0.35 - 3); o.scale.setScalar(r)
    }
    place(this.earth.root, c.ex0, c.ey, c.es); place(this.moon.root, c.mx, c.my, c.ms)
    this.earth.tick(t); this.moon.tick(t)
    this.stars.root.visible = c.star > 0.01
    this.stars.u.a.value = c.star; this.stars.u.t.value = t; this.stars.u.off.value = input.scroll * 0.0016
    this.stars.root.position.set(-this.px * 0.25, this.py * 0.2, 0)
    this.bub.root.visible = c.bub > 0.01
    if (this.bub.root.visible) {
      this.bub.mat.uniforms.t.value = t; this.bub.mat.uniforms.a.value = c.bub
      this.bub.root.children.forEach((o, i) => {
        const u = o.userData
        o.position.x = u.x * hw - this.px * (0.12 + i * 0.05); o.position.y = u.y * hh + Math.sin(t * 0.35 + i * 2) * 0.09 + (1 - c.bub) * (2 + i)
        o.rotation.set(Math.sin(t * 0.2 + i) * 0.12, t * 0.05 * (i % 2 ? 1 : -1), Math.sin(t * 0.17 + i) * 0.1)
      })
    }

    /* light: soft studio on the pale pages, hard sun in the dark */
    const d = c.dark
    this.scene.environmentIntensity = lerp(0.62, 0.26, d)
    this.key.intensity = lerp(1.9, 2.9, d); this.rim.intensity = lerp(0.6, 3.4, d); this.warm.intensity = lerp(0, 1.6, d)
    this.r.toneMappingExposure = lerp(1.0, 1.02, d)
    this.r.shadowMap.autoUpdate = inView || bv
    this.r.render(this.scene, this.cam)

    /* part labels on the exploded view */
    if (this.labels.length) {
      const on = inView && c.ex > 0.86
      LABELS.forEach(([n, , at], i) => {
        const el = this.labels[i]
        if (!el) return
        el.classList.toggle('on', on)
        if (!on) return
        const v = new THREE.Vector3(...at).applyMatrix4(this.suit.parts[n].obj.matrixWorld).project(this.cam)
        el.style.transform = `translate(${((v.x + 1) / 2) * innerWidth}px,${((1 - v.y) / 2) * this.H}px)`
      })
    }
  }
}
