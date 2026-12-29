import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { bellows, clamp, curve, knots, lathe, lerp, limb, shell, smooth, type Surf } from './geo'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/* ---------- materials ---------- */

function fabricBump() {
  const s = 256
  const c = document.createElement('canvas')
  c.width = c.height = s
  const x = c.getContext('2d')!
  const im = x.createImageData(s, s)
  for (let i = 0; i < s * s; i++) {
    const u = i % s, v = (i / s) | 0
    const weave = Math.sin((u / s) * Math.PI * 64) * Math.sin((v / s) * Math.PI * 64)
    const g = 128 + weave * 40 + (Math.random() - 0.5) * 50
    im.data.set([g, g, g, 255], i * 4)
  }
  x.putImageData(im, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

/** Triplanar bump, so none of the generated parts need UVs. */
function triplanar(m: THREE.MeshPhysicalMaterial, tex: THREE.Texture, scale: number, amt: number) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uTri = { value: tex }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vOP; varying vec3 vON; uniform sampler2D uTri;
        float triH(vec3 p, vec3 w){ return texture2D(uTri,p.yz).r*w.x + texture2D(uTri,p.xz).r*w.y + texture2D(uTri,p.xy).r*w.z; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 w = abs(normalize(vON)); w /= (w.x+w.y+w.z);
          float h = triH(vOP*${scale.toFixed(2)}, w);
          vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
          float hx = dFdx(h)*${amt.toFixed(4)}, hy = dFdy(h)*${amt.toFixed(4)};
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
          float det = dot(dpx, r1);
          float fade = clamp(1.0 - length(fwidth(vOP))*${(scale * 9).toFixed(1)}, 0.0, 1.0);
          vec3 g = sign(det) * (hx*r1 + hy*r2) * fade;
          normal = normalize(abs(det)*normal - g); }`)
  }
}

export function makeMaterials() {
  const bump = fabricBump()
  const white = new THREE.MeshPhysicalMaterial({ color: '#e9e7e3', roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.4 })
  const cloth = new THREE.MeshPhysicalMaterial({ color: '#dedcd8', roughness: 0.85, sheen: 0.4, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffffff') })
  triplanar(cloth, bump, 3.4, 0.006)
  const grey = new THREE.MeshPhysicalMaterial({ color: '#7d828d', roughness: 0.38, metalness: 0.75 })
  const dark = new THREE.MeshPhysicalMaterial({ color: '#2b2e37', roughness: 0.6, metalness: 0.2 })
  const orange = new THREE.MeshPhysicalMaterial({ color: '#f0501e', roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.3 })
  const peach = new THREE.MeshPhysicalMaterial({ color: '#ff9468', roughness: 0.7, side: THREE.DoubleSide, flatShading: true, sheen: 0.5, sheenColor: new THREE.Color('#ffd9c4') })
  const gold = new THREE.MeshPhysicalMaterial({ color: '#c98f35', roughness: 0.09, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.04, side: THREE.DoubleSide, envMapIntensity: 1.5 })
  const body = new THREE.MeshPhysicalMaterial({ color: '#8b8f9b', roughness: 0.6 })
  const lace = new THREE.MeshPhysicalMaterial({ color: '#25335e', roughness: 0.6 })
  return { white, cloth, grey, dark, orange, peach, gold, body, lace }
}
export type Mats = ReturnType<typeof makeMaterials>

/* ---------- hard shell ---------- */

const shA = knots([[0, 0.665], [0.12, 0.69], [0.5, 0.75], [0.9, 0.74], [1.15, 0.64], [1.32, 0.5], [1.46, 0.435]])
const shB = knots([[0, 0.665], [0.12, 0.68], [0.5, 0.7], [0.9, 0.66], [1.15, 0.58], [1.32, 0.48], [1.46, 0.435]])
const armAxis = [-1, 1].map((s) => V(0.93 * s, 0.22, 0.2).normalize())
const armCentre = [-1, 1].map((s) => V(0.7 * s, 0.86, 0.02))
const HOLE = 0.4

const shellSurf: Surf = (u, v) => {
  const y = clamp(v) * 1.46
  const th = u * Math.PI * 2
  const n = 2.25
  const c = Math.sin(th), s = Math.cos(th)
  const k = Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s), n), -1 / n)
  const p = V(shA(y) * c * k, y, shB(y) * s * k)
  // pull the sides out into flat collars for the shoulder bearings
  for (let i = 0; i < 2; i++) {
    const d = p.clone().sub(armCentre[i])
    if (d.x * armAxis[i].x < -0.45) continue
    const ax = d.dot(armAxis[i])
    const r = Math.sqrt(Math.max(0, d.lengthSq() - ax * ax))
    p.addScaledVector(armAxis[i], -ax * smooth(0.62, 0.45, r))
  }
  return p
}
const armHole = (p: THREE.Vector3) => {
  let m = -1
  for (let i = 0; i < 2; i++) {
    const d = p.clone().sub(armCentre[i])
    if (d.x * armAxis[i].x < -0.4) continue
    const ax = d.dot(armAxis[i])
    m = Math.max(m, HOLE - Math.sqrt(Math.max(0, d.lengthSq() - ax * ax)))
  }
  return m
}
/** Viewing window: a rounded trapezoid, like the printed part. */
const windowSdf = (p: THREE.Vector3) => {
  if (p.z < 0) return 1
  const cy = 0.63, hh = 0.42
  const y = p.y - cy
  const half = lerp(0.36, 0.2, clamp((y + hh) / (2 * hh)))
  const x = Math.abs(p.x), r = 0.07
  const dx = (x - half + r) * 0.98, dy = Math.abs(y) - hh + r
  const cham = (x + -y * 0.9 - 0.62) * 0.74 // clipped lower corners
  return Math.max(Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r, cham)
}

/** Trace a star-shaped outline on the front of a surface and run a bead around it. */
function bead(at: (a: number, r: number) => THREE.Vector3, sdf: (p: THREE.Vector3) => number, rad: number, max = 1.2) {
  const pts: THREE.Vector3[] = []
  for (let i = 0; i < 140; i++) {
    const a = (i / 140) * Math.PI * 2
    let lo = 0, hi = max
    for (let k = 0; k < 26; k++) { const m = (lo + hi) / 2; if (sdf(at(a, m)) < 0) lo = m; else hi = m }
    pts.push(at(a, lo))
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 420, rad, 10, true)
}
const onSurf = (surf: Surf, x: number, v: number) => {
  // find u on the front half with the requested x
  let lo = -0.24, hi = 0.24
  for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (surf(m, v).x < x) lo = m; else hi = m }
  return surf(lo, v)
}

/* ---------- helmet ---------- */

const HY = 2.02
const helmetR = (y: number) => {
  if (y >= HY) return 0.57 * Math.sqrt(Math.max(0, 1 - ((y - HY) / 0.545) ** 2))
  return 0.57 - 0.075 * smooth(HY, 1.72, y)
}
const helmetSurf: Surf = (u, v) => {
  const th = u * Math.PI * 2
  const split = 0.32
  const y = v < split ? lerp(1.6, HY, v / split) : HY + 0.545 * Math.sin(((clamp(v) - split) / (1 - split)) * Math.PI / 2)
  const r = helmetR(y)
  return V(r * Math.sin(th), y, r * 0.97 * Math.cos(th))
}
const visorSdf = (p: THREE.Vector3) => {
  if (p.z < -0.1) return 1
  const az = Math.abs(Math.atan2(p.x, p.z)) * 0.55
  const y = p.y - 1.995
  const ay = Math.abs(y)
  const r = 0.05
  const dx = az - 0.475 + r, dy = ay - 0.262 + r
  const box = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r
  return Math.max(box, (az + ay * (y < 0 ? 0.95 : 0.8) - (y < 0 ? 0.545 : 0.57)) * 0.75)
}

/* ---------- body + pleated liner ---------- */

const bA = knots([[-0.02, 0.44], [0.2, 0.41], [0.45, 0.44], [0.75, 0.5], [0.98, 0.5], [1.12, 0.4], [1.2, 0.22], [1.45, 0.17]])
const bB = knots([[-0.02, 0.36], [0.2, 0.33], [0.45, 0.35], [0.75, 0.38], [0.98, 0.33], [1.12, 0.26], [1.2, 0.2], [1.45, 0.17]])
const bodySurf: Surf = (u, v) => {
  const y = lerp(-0.02, 1.45, clamp(v))
  const th = u * Math.PI * 2
  const p = V(bA(y) * Math.sin(th), y, bB(y) * Math.cos(th))
  for (const s of [-1, 1]) {
    const d = Math.hypot((p.x - 0.19 * s) / 0.2, (y - 0.74) / 0.2)
    if (p.z > 0) p.z += 0.11 * Math.exp(-d * d * 1.1)
  }
  return p
}
const linerKeep = (sign: number) => (p: THREE.Vector3) => Math.max(
  -p.z * sign - 0.0,
  p.y - (0.98 + Math.min(0.16, Math.max(0, Math.abs(p.x) - 0.12) * 0.9)), // neckline
  0.27 - Math.hypot((Math.abs(p.x) - 0.62), (p.y - 0.93) * 0.9), // armholes
)
/** 36 pleats round the chest, herringboned so they fold both ways. */
export function linerGeometry(sign: number, amp: number) {
  const PLEATS = 36, ROWS = 9
  const base: Surf = (u, v) => {
    // shear the grid along the herringbone so every crease lands on a mesh edge
    const chev = Math.abs(((v * ROWS) % 2) - 1)
    const uu = u - (chev * 0.85) / PLEATS
    const vv = lerp(0.03, 0.8, clamp(v))
    const e = 2e-3
    const p = bodySurf(uu, vv)
    const n = bodySurf(uu + e, vv).sub(bodySurf(uu - e, vv)).cross(bodySurf(uu, vv + e).sub(bodySurf(uu, vv - e))).normalize()
    const ph = u * PLEATS
    const saw = Math.abs((ph - Math.floor(ph + 1e-6)) * 2 - 1)
    return p.addScaledVector(n, 0.03 + saw * amp)
  }
  return shell(base, PLEATS * 4, ROWS * 6, linerKeep(sign), 0)
}

/* ---------- assembly ---------- */

export interface Part { obj: THREE.Object3D; off: THREE.Vector3; rot?: THREE.Vector3 }

export function buildSuit(m: Mats) {
  const root = new THREE.Group()
  const parts: Record<string, Part> = {}
  const part = (name: string, off: [number, number, number], ...ms: THREE.Object3D[]) => {
    const g = new THREE.Group()
    g.add(...ms)
    root.add(g)
    parts[name] = { obj: g, off: V(...off) }
    return g
  }
  const mesh = (g: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(g, mat)
    o.position.set(x, y, z)
    o.castShadow = o.receiveShadow = true
    return o
  }
  const box = (w: number, h: number, d: number, r: number, mat: THREE.Material, x = 0, y = 0, z = 0) => mesh(new RoundedBoxGeometry(w, h, d, 5, r), mat, x, y, z)

  /* front and back shell */
  const keepF = (p: THREE.Vector3) => Math.max(armHole(p), -p.z, -windowSdf(p))
  const keepB = (p: THREE.Vector3) => Math.max(armHole(p), p.z)
  const front = part('front', [0, -0.1, 2.5], mesh(shell(shellSurf, 260, 150, keepF, 0.045), m.white))
  front.add(mesh(bead((a, r) => {
    const y = 0.63 + Math.sin(a) * r
    return onSurf(shellSurf, clamp(Math.cos(a) * r, -0.55, 0.55), clamp(y / 1.46))
  }, windowSdf, 0.02, 0.6), m.white))
  part('back', [0, 0.0, -1.25], mesh(shell(shellSurf, 260, 150, keepB, 0.045), m.white))

  /* bearings */
  const ringProfile = (r: number, h: number): [number, number][] => [
    [r - 0.07, 0], [r + 0.02, 0], [r + 0.02, h * 0.24], [r - 0.012, h * 0.3], [r - 0.012, h * 0.42], [r + 0.03, h * 0.46],
    [r + 0.03, h * 0.74], [r - 0.005, h * 0.8], [r - 0.005, h], [r - 0.07, h], [r - 0.07, 0]]
  const ring = (r: number, h: number, y: number, clamps: number) => {
    const g = new THREE.Group()
    g.add(mesh(lathe(ringProfile(r, h)), m.grey, 0, y, 0))
    for (let i = 0; i < clamps; i++) {
      const a = (i / clamps) * Math.PI * 2 + 0.2
      const b = box(0.075, h * 1.12, 0.05, 0.012, m.grey, Math.sin(a) * (r + 0.02), y + h / 2, Math.cos(a) * (r + 0.02))
      b.rotation.y = a
      g.add(b)
    }
    return g
  }
  part('waist', [0, -0.75, 0], ring(0.7, 0.14, -0.08, 8))
  part('neck', [0, 0.35, 0], ring(0.5, 0.13, 1.45, 6))

  /* helmet */
  const helmet = part('helmet', [0, 1.25, 0], mesh(shell(helmetSurf, 220, 120, (p) => -visorSdf(p), 0.045), m.white))
  const visAt = (a: number, r: number) => {
    const az = (Math.cos(a) * r) / 0.55, y = 1.995 + Math.sin(a) * r, R = helmetR(y)
    return V(R * Math.sin(az), y, R * 0.97 * Math.cos(az))
  }
  helmet.add(mesh(bead(visAt, visorSdf, 0.026, 0.7), m.white))
  helmet.add(mesh(lathe([[0.45, 0], [0.535, 0], [0.54, 0.03], [0.52, 0.06], [0.52, 0.09], [0.5, 0.1]]), m.white, 0, 1.57, 0))
  for (const s of [-1, 1]) {
    helmet.add(box(0.08, 0.2, 0.17, 0.03, m.white, 0.58 * s, 2.0, -0.1), box(0.05, 0.1, 0.08, 0.02, m.grey, 0.625 * s, 2.0, -0.1))
  }
  const visorSurf: Surf = (u, v) => {
    const az = lerp(-1, 1, u), y = lerp(1.72, 2.27, clamp(v))
    const R = helmetR(y)
    const p = V(R * Math.sin(az), y, R * 0.97 * Math.cos(az))
    const bulge = 0.03 * smooth(0, 0.16, -visorSdf(p)) - 0.004
    return p.multiply(V(1 + bulge * 1.5, 1, 1 + bulge * 1.5))
  }
  part('visor', [0, 1.25, 1.05], mesh(shell(visorSurf, 90, 60, visorSdf, 0), m.gold))

  /* head + body forms */
  const headSurf: Surf = (u, v) => {
    const t = clamp(v), th = u * Math.PI * 2
    const y = lerp(1.44, 2.26, t)
    const r = knots([[1.44, 0.16], [1.58, 0.165], [1.72, 0.2], [1.9, 0.27], [2.05, 0.285], [2.18, 0.22], [2.26, 0.01]])(y)
    return V(r * 0.9 * Math.sin(th), y, r * 1.1 * Math.cos(th) + 0.03)
  }
  part('head', [0, 0.72, 0], mesh(shell(headSurf, 64, 64, null), m.body))
  const body = part('body', [0, 0, 0], mesh(shell(bodySurf, 120, 90, null), m.body))
  for (const s of [-1, 1]) body.add(mesh(limb(curve([0.36 * s, 0.98, 0], [0.5 * s, 0.94, 0.01], [0.62 * s, 0.86, 0.03]), (t) => 0.15 - t * 0.02, 20, 32), m.body))
  body.add(mesh(lathe([[0, 0], [0.45, 0], [0.45, 0.05], [0.4, 0.07]]), m.dark, 0, -0.07, 0))

  /* liner */
  const linF = part('linerF', [0, 0, 0.72], mesh(linerGeometry(1, 0.055), m.peach))
  part('linerB', [0, 0, -0.55], mesh(linerGeometry(-1, 0.055), m.peach))

  /* the dial and its lace */
  const dialG = new THREE.Group()
  const knob = new THREE.Shape()
  for (let i = 0; i <= 160; i++) {
    const a = (i / 160) * Math.PI * 2, r = 0.085 + 0.006 * Math.cos(a * 14)
    if (i) knob.lineTo(Math.cos(a) * r, Math.sin(a) * r); else knob.moveTo(r, 0)
  }
  dialG.add(mesh(new THREE.ExtrudeGeometry(knob, { depth: 0.05, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3 }), m.orange))
  dialG.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 40).rotateX(Math.PI / 2), m.orange))
  dialG.position.set(0, 0.82, 0.5)
  dialG.rotation.x = -0.12
  part('dial', [0, 0.04, 1.25], dialG)
  const laceAt = (x: number, y: number) => onSurf(bodySurf, x, (y + 0.02) / 1.47).add(V(0, 0, 0.12))
  const run = [[-0.31, 0.34], [-0.2, 0.5], [-0.13, 0.66], [0, 0.82], [0.13, 0.66], [0.2, 0.5], [0.31, 0.34]].map(([x, y]) => laceAt(x, y))
  linF.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(run, false, 'catmullrom', 0.15), 80, 0.009, 8), m.lace))
  for (const i of [0, 2, 4, 6]) linF.add(mesh(new THREE.SphereGeometry(0.026, 20, 14), m.orange, run[i].x, run[i].y, run[i].z))

  /* shoulders and upper arms */
  const arms: THREE.Group[] = []
  const elbows: THREE.Vector3[] = []
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), armAxis[i])
    const ins = mesh(lathe([[0.37, -0.02], [0.455, -0.02], [0.468, 0.02], [0.468, 0.07], [0.45, 0.085], [0.45, 0.115], [0.37, 0.115], [0.37, -0.02]]), m.orange)
    ins.position.copy(armCentre[i]); ins.quaternion.copy(q)
    part(i ? 'insR' : 'insL', [0.62 * s, 0.12, 0.14], ins)
    const a = armCentre[i].clone().addScaledVector(armAxis[i], 0.1)
    const b = a.clone().addScaledVector(armAxis[i], 0.24)
    const c3 = new THREE.CatmullRomCurve3([a, b, V(1.2 * s, 0.68, 0.24), V(1.32 * s, 0.38, 0.36)], false, 'centripetal')
    const arm = part(i ? 'armR' : 'armL', [1.25 * s, 0.25, 0.3], mesh(limb(c3, (t) => lerp(0.4, 0.29, smooth(0, 1, t)) + bellows(t, 7, 0.075) * (1 - smooth(0.93, 1, t)), 240, 64), m.cloth))
    arms.push(arm)
    elbows.push(c3.getPointAt(1))
  }

  /* life-support pack */
  const pack = part('pack', [0, 0.05, -2.3], box(1.02, 1.36, 0.42, 0.1, m.white, 0, 0.92, -0.92))
  pack.add(box(0.7, 0.42, 0.06, 0.04, m.white, 0, 1.16, -1.14), box(0.7, 0.34, 0.06, 0.04, m.cloth, 0, 0.6, -1.14),
    box(0.16, 0.05, 0.05, 0.015, m.orange, 0.24, 1.42, -1.13), box(0.62, 0.9, 0.24, 0.06, m.dark, 0, 0.85, -0.68))

  /* ---- the rest of the astronaut: only in the weightless scenes ---- */
  const limbs: Part[] = []
  const extra = (off: [number, number, number], ...ms: THREE.Object3D[]) => {
    const g = new THREE.Group(); g.add(...ms); root.add(g); limbs.push({ obj: g, off: V(...off) }); return g
  }
  const glove = (at: THREE.Vector3, dir: THREE.Vector3, palm: THREE.Vector3, side: number, curl: number) => {
    const g = new THREE.Group()
    const y = dir.clone().normalize(), z = palm.clone().addScaledVector(y, -palm.dot(y)).normalize(), x = y.clone().cross(z)
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
    g.position.copy(at)
    g.add(mesh(lathe([[0.1, -0.02], [0.215, -0.02], [0.225, 0.02], [0.225, 0.07], [0.205, 0.09], [0.1, 0.09]]), m.orange))
    g.add(mesh(limb(curve([0, 0.05, 0], [0, 0.17, 0], [0, 0.27, 0.0]), (t) => lerp(0.185, 0.165, t), 20, 40), m.cloth))
    const p = box(0.33, 0.32, 0.17, 0.08, m.cloth, 0, 0.36, 0); g.add(p)
    g.add(box(0.24, 0.17, 0.05, 0.022, m.white, 0, 0.36, -0.085))
    const len = [0.24, 0.29, 0.27, 0.2]
    for (let k = 0; k < 4; k++) {
      const fx = (k - 1.5) * 0.082, sp = (k - 1.5) * 0.045, L = len[k]
      const c = curve([fx, 0.46, 0], [fx + sp * 0.5, 0.46 + L * 0.5, 0.012 + curl * 0.05], [fx + sp, 0.46 + L * (1 - curl * 0.25), 0.03 + curl * 0.2])
      g.add(mesh(limb(c, (t) => 0.044 * Math.sqrt(Math.max(0.0001, 1 - smooth(0.82, 1, t) * 0.96)) + bellows(t, 4, 0.006), 40, 18), m.cloth))
    }
    const th = curve([0.12 * side, 0.27, 0.03], [0.23 * side, 0.37, 0.07], [0.27 * side, 0.51, 0.1 + curl * 0.08])
    g.add(mesh(limb(th, (t) => 0.052 * Math.sqrt(Math.max(0.0001, 1 - smooth(0.82, 1, t) * 0.96)) + bellows(t, 3, 0.006), 40, 18), m.cloth))
    return g
  }
  const forearm = (e: THREE.Vector3, pts: [number, number, number][], palm: THREE.Vector3, side: number, curl: number, off: [number, number, number]) => {
    const c = new THREE.CatmullRomCurve3([e, ...pts.map((p) => V(...p))], false, 'centripetal')
    const end = c.getPointAt(1), t = c.getTangentAt(1)
    const cuff = mesh(lathe([[0.2, -0.05], [0.33, -0.05], [0.335, 0], [0.335, 0.05], [0.315, 0.07], [0.2, 0.07]]), m.grey)
    cuff.position.copy(e); cuff.quaternion.setFromUnitVectors(V(0, 1, 0), c.getTangentAt(0))
    extra(off, mesh(limb(c, (q) => lerp(0.285, 0.19, q) + bellows(q, 9, 0.042) * (1 - smooth(0.7, 1, q) * 0.7), 240, 56), m.cloth), cuff, glove(end, t, palm, side, curl))
  }
  // left hand raised and open, right arm reaching away: the free-fall pose
  forearm(elbows[0], [[-1.5, 0.12, 0.62], [-1.78, 0.42, 0.92], [-1.88, 0.95, 1.0]], V(0.25, 0, 1), 1, 0.15, [-2.2, 0.6, 0.6])
  forearm(elbows[1], [[1.44, 0.1, 0.55], [1.72, -0.12, 0.86], [2.16, -0.16, 1.05]], V(0, -1, 0.3), -1, 0.45, [2.2, -0.4, 0.6])

  const hipSurf: Surf = (u, v) => {
    const t = clamp(v), th = u * Math.PI * 2
    const y = lerp(-0.72, -0.06, t)
    const a = knots([[-0.72, 0.03], [-0.68, 0.34], [-0.55, 0.62], [-0.3, 0.69], [-0.06, 0.64]])(y)
    const b = knots([[-0.72, 0.03], [-0.68, 0.24], [-0.55, 0.45], [-0.3, 0.55], [-0.06, 0.62]])(y)
    const w = bellows(t, 4, 0.03)
    return V((a + w) * Math.sin(th), y, (b + w) * Math.cos(th))
  }
  extra([0, -2.2, 0], mesh(shell(hipSurf, 90, 90, null), m.cloth), box(0.5, 0.07, 0.05, 0.02, m.orange, 0, -0.2, 0.585))

  const leg = (pts: [number, number, number][], toe: THREE.Vector3, off: [number, number, number]) => {
    const c = curve(...pts)
    const end = c.getPointAt(1), dn = c.getTangentAt(1)
    const pant = mesh(limb(c, (t) => {
      const knee = Math.exp(-(((t - 0.52) / 0.09) ** 2))
      return lerp(0.36, 0.225, Math.pow(t, 0.8)) + knee * 0.025 + bellows(t, 17, 0.036)
    }, 420, 60), m.cloth)
    const boot = new THREE.Group()
    const y = dn.clone().negate(), z = toe.clone().addScaledVector(y, -toe.dot(y)).normalize(), x = y.clone().cross(z)
    boot.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
    boot.position.copy(end)
    boot.add(mesh(lathe([[0.1, -0.03], [0.262, -0.03], [0.27, 0], [0.27, 0.05], [0.25, 0.07], [0.1, 0.07]]), m.grey))
    const upper: Surf = (u, v) => {
      const t = clamp(v), th = u * Math.PI * 2, y0 = lerp(-0.42, 0, t)
      const f = knots([[-0.42, 0.46], [-0.3, 0.47], [-0.2, 0.36], [-0.1, 0.25], [0, 0.24]])(y0)
      const k = Math.cos(th)
      return V(lerp(0.225, 0.235, t) * Math.sin(th), y0, k > 0 ? f * k * 1.0 : 0.25 * k)
    }
    boot.add(mesh(shell(upper, 64, 40, null), m.cloth))
    const sole = new THREE.Shape()
    for (let i = 0; i <= 80; i++) {
      const a = (i / 80) * Math.PI * 2, k = Math.cos(a), px = 0.245 * Math.sin(a), pz = (k > 0 ? 0.49 : 0.27) * k
      if (i) sole.lineTo(px, pz); else sole.moveTo(px, pz)
    }
    const sg = new THREE.ExtrudeGeometry(sole, { depth: 0.09, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 4 }).rotateX(Math.PI / 2)
    boot.add(mesh(sg, m.dark, 0, -0.41, 0))
    const strap = mesh(new THREE.TorusGeometry(0.247, 0.02, 10, 60).rotateX(Math.PI / 2), m.orange, 0, -0.06, 0.0)
    boot.add(strap)
    extra(off, pant, boot)
  }
  leg([[-0.3, -0.46, 0.02], [-0.4, -0.95, 0.24], [-0.47, -1.5, 0.42], [-0.5, -2.0, 0.2], [-0.52, -2.42, -0.1]], V(0, 0.2, 1), [-0.6, -3, 0])
  leg([[0.3, -0.46, 0.04], [0.42, -0.9, 0.42], [0.5, -1.25, 0.74], [0.54, -1.72, 0.55], [0.55, -2.12, 0.18]], V(0.1, -0.2, 1), [0.7, -3, 0.4])

  root.userData.dial = dialG
  return { root, parts, limbs, dial: dialG }
}
export type Suit = ReturnType<typeof buildSuit>
