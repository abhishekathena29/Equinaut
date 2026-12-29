import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { lathe } from './geo'
import type { Mats } from './suit'

/** The full-size test bench, in millimetres; the group is scaled for the scene. */
export const BENCH = { teeth: 24, pleats: 6, panel: 10, height: 28, open: 120, closed: 60, clicks: 48 }
export const lengthAt = (deg: number) => 2 * BENCH.pleats * BENCH.panel * Math.sin((deg * Math.PI) / 360)
export const angleAt = (mm: number) => (Math.asin(mm / (2 * BENCH.pleats * BENCH.panel)) * 360) / Math.PI
export const OPEN = lengthAt(120), CLOSED = lengthAt(60)

function knobFace() {
  const c = document.createElement('canvas')
  c.width = c.height = 1024
  const x = c.getContext('2d')!
  x.fillStyle = '#f0501e'; x.fillRect(0, 0, 1024, 1024)
  x.strokeStyle = x.fillStyle = '#b8340c'; x.lineWidth = 16; x.lineCap = 'round'
  x.beginPath(); x.arc(512, 512, 385, Math.PI * 1.22, Math.PI * 1.76); x.stroke()
  const a = Math.PI * 1.76, ex = 512 + 385 * Math.cos(a), ey = 512 + 385 * Math.sin(a)
  x.save(); x.translate(ex, ey); x.rotate(a + Math.PI / 2); x.beginPath(); x.moveTo(-34, -40); x.lineTo(18, 0); x.lineTo(-34, 40); x.stroke(); x.restore()
  x.textAlign = 'center'; x.font = "700 270px 'Sora Variable', sans-serif"; x.fillText('eq', 512, 560)
  x.font = "700 74px 'Sora Variable', sans-serif"; x.fillText('PULL TO FREE', 512, 710)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}

export function buildBench(m: Mats) {
  const root = new THREE.Group()
  const mesh = (g: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, p: THREE.Object3D = root) => {
    const o = new THREE.Mesh(g, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o
  }
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, r = 1, p: THREE.Object3D = root) =>
    mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z, p)

  const X0 = -22 // fixed post
  box(130, 5, 56, m.dark, 36, 0, 0); box(130, 7, 4, m.dark, 36, 4, 27); box(130, 7, 4, m.dark, 36, 4, -27)
  box(62, 5, 60, m.dark, -56, 0, 0)
  for (let i = 0; i <= 12; i++) box(0.7, 0.6, i % 6 ? 1.6 : 3, m.body, X0 + 4 + CLOSED + ((OPEN - CLOSED) * i) / 12, 7.6, 27, 0.2)
  box(6, 38, 46, m.dark, X0, 19, 0, 1.5)

  /* ratchet housing with 24 internal teeth */
  const hx = -57
  box(52, 4, 52, m.white, hx, 4.4, 0, 1.8)
  for (const a of [-1, 1]) for (const b of [-1, 1]) mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.6, 20), m.dark, hx + 21 * a, 6.3, 21 * b)
  mesh(lathe([[17, 6], [22, 6], [22, 27], [21.4, 27.6], [19, 27.6], [19, 14], [17, 14]]), m.white, hx, 0, 0)
  for (let i = 0; i < BENCH.teeth; i++) {
    const a = (i / BENCH.teeth) * Math.PI * 2
    const t = box(2, 8, 2.4, m.white, hx + Math.cos(a) * 18.4, 22.5, Math.sin(a) * 18.4, 0.3)
    t.rotation.y = -a + 0.5
  }
  const spool = new THREE.Group(); spool.position.set(hx, 0, 0); root.add(spool)
  mesh(lathe([[0, 9], [14, 9], [14, 11], [8, 12], [8, 17], [14, 18], [14, 20], [6, 20], [6, 23], [0, 23]]), m.grey, 0, 0, 0, spool)

  const pawl = new THREE.Group(); pawl.position.set(hx, 0, 0); root.add(pawl)
  mesh(lathe([[0, 22], [11, 22], [11.6, 22.6], [11.6, 24.6], [11, 25], [0, 25]]), m.orange, 0, 0, 0, pawl)
  mesh(new THREE.CylinderGeometry(3.4, 3.4, 9, 6), m.orange, 0, 18, 0, pawl)
  for (let i = 0; i < 3; i++) {
    const g = new THREE.TorusGeometry(14.6, 0.9, 10, 30, 1.25).rotateX(Math.PI / 2)
    mesh(g, m.orange, 0, 23.6, 0, pawl).rotation.y = (i * Math.PI * 2) / 3
    const a = (i * Math.PI * 2) / 3
    const arm = box(4.6, 2, 2.6, m.orange, Math.cos(a) * 12.6, 23.6, -Math.sin(a) * 12.6, 0.4, pawl); arm.rotation.y = a
  }

  const knob = new THREE.Group(); knob.position.set(hx, 0, 0); root.add(knob)
  const sh = new THREE.Shape()
  for (let i = 0; i <= 480; i++) {
    const a = (i / 480) * Math.PI * 2
    const r = 23.4 - 1.5 * Math.pow(Math.max(0, Math.cos(a * 16)), 3)
    if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(r, 0)
  }
  mesh(new THREE.ExtrudeGeometry(sh, { depth: 9, bevelSize: 0.9, bevelThickness: 1.1, bevelSegments: 4 }).rotateX(-Math.PI / 2), m.orange, 0, 28.6, 0, knob)
  const faceMat = new THREE.MeshPhysicalMaterial({ map: knobFace(), roughness: 0.42, clearcoat: 0.4 })
  mesh(new THREE.CircleGeometry(21.4, 90).rotateX(-Math.PI / 2), faceMat, 0, 38.85, 0, knob)

  /* the TPU pleat sample, refolded every frame */
  const n = BENCH.pleats * 2
  const pg = new THREE.BufferGeometry()
  const pos = new THREE.Float32BufferAttribute(new Float32Array(n * 6 * 3), 3)
  pg.setAttribute('position', pos)
  pg.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(n * 6 * 3), 3))
  const pleat = mesh(pg, m.peach); pleat.frustumCulled = false

  const car = new THREE.Group(); root.add(car)
  box(22, 6, 48, m.grey, 9, 7, 0, 1, car); box(6, 32, 46, m.grey, 3, 22, 0, 1.5, car)
  const lace = mesh(new THREE.CylinderGeometry(0.55, 0.55, 1, 10).rotateZ(Math.PI / 2), m.lace, 0, 15, 15)

  let last = -1
  const fold = (deg: number) => {
    if (Math.abs(deg - last) < 1e-4) return
    last = deg
    const L = lengthAt(deg), dx = L / n, dz = BENCH.panel * Math.cos((deg * Math.PI) / 360) / 2
    const x0 = X0 + 3, y0 = 6.5, y1 = y0 + BENCH.height
    for (let i = 0; i < n; i++) {
      const a = x0 + i * dx, b = a + dx, za = i % 2 ? dz : -dz, zb = -za
      const q = [a, y0, za, b, y0, zb, b, y1, zb, a, y0, za, b, y1, zb, a, y1, za]
      ;(pos.array as Float32Array).set(q, i * 18)
    }
    pos.needsUpdate = true
    pg.computeVertexNormals()
    car.position.x = x0 + L
    const lx = hx + 14
    lace.scale.x = x0 + L - lx; lace.position.x = (lx + x0 + L) / 2
  }
  fold(120)
  /** ex: 0 assembled, 1 lifted apart */
  const explode = (ex: number, lift: number) => {
    knob.position.y = ex * 62 + lift * 3.4
    pawl.position.y = ex * 36
    spool.position.y = ex * 15
  }
  const spin = (rad: number, free: number) => { knob.rotation.y = -rad; pawl.rotation.y = -rad; spool.rotation.y = -rad + free }
  return { root, fold, explode, spin, knob }
}
export type Bench = ReturnType<typeof buildBench>
