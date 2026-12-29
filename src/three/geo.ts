import * as THREE from 'three'

/** Small modelling toolkit. 1 unit = 100 mm on the 1:3 torso model. */

export type Surf = (u: number, v: number) => THREE.Vector3
export type Sdf = (p: THREE.Vector3) => number // keep where sdf <= 0

interface Vtx { p: THREE.Vector3; n: THREE.Vector3 }

/** Sample a parametric surface, cut it with a signed distance and give it wall thickness. */
export function shell(surf: Surf, nu: number, nv: number, keep: Sdf | null, wall = 0): THREE.BufferGeometry {
  const e = 1e-3
  const grid: Vtx[][] = []
  for (let j = 0; j <= nv; j++) {
    const row: Vtx[] = []
    for (let i = 0; i <= nu; i++) {
      const u = i / nu
      const v = j / nv
      const p = surf(u, v)
      const du = surf(u + e, v).sub(surf(u - e, v))
      const dv = surf(u, Math.min(1, v + e)).sub(surf(u, Math.max(0, v - e)))
      const n = du.cross(dv).normalize()
      if (!Number.isFinite(n.x) || n.lengthSq() < 0.5) n.set(0, v > 0.5 ? 1 : -1, 0)
      row.push({ p, n })
    }
    grid.push(row)
  }
  const pos: number[] = []
  const nor: number[] = []
  const put = (p: THREE.Vector3, n: THREE.Vector3) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z) }
  const inner = (a: Vtx) => a.p.clone().addScaledVector(a.n, -wall)
  const tri = (a: Vtx, b: Vtx, c: Vtx) => {
    put(a.p, a.n); put(b.p, b.n); put(c.p, c.n)
    if (wall) for (const q of [a, c, b]) put(inner(q), q.n.clone().negate())
  }
  const rim = (a: Vtx, b: Vtx) => {
    if (!wall) return
    const ai = inner(a)
    const bi = inner(b)
    const n = b.p.clone().sub(a.p).cross(ai.clone().sub(a.p)).normalize()
    for (const q of [a.p, bi, b.p, a.p, ai, bi]) put(q, n)
  }
  const mix = (a: Vtx, b: Vtx, da: number, db: number): Vtx => {
    const t = da / (da - db)
    return { p: a.p.clone().lerp(b.p, t), n: a.n.clone().lerp(b.n, t).normalize() }
  }
  const clip = (t: Vtx[]) => {
    if (!keep) return tri(t[0], t[1], t[2])
    const d = t.map((q) => keep(q.p))
    const out: Vtx[] = []
    const cut: Vtx[] = []
    for (let i = 0; i < 3; i++) {
      const k = (i + 1) % 3
      if (d[i] <= 0) out.push(t[i])
      if (d[i] <= 0 !== d[k] <= 0) { const m = mix(t[i], t[k], d[i], d[k]); out.push(m); cut.push(m) }
    }
    for (let i = 1; i + 1 < out.length; i++) tri(out[0], out[i], out[i + 1])
    if (cut.length === 2) rim(cut[0], cut[1])
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i + 1], d = grid[j + 1][i]
    clip([a, b, c]); clip([a, c, d])
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  return g
}

/** Lathe from [radius, y] pairs with crisp edges. */
export function lathe(pts: [number, number][], seg = 96) {
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg).toNonIndexed()
  g.deleteAttribute('uv')
  g.computeVertexNormals()
  // smooth around the axis, keep hard edges along the profile
  const p = g.attributes.position, n = g.attributes.normal
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getZ(i))
    if (r < 1e-5) continue
    const h = Math.hypot(n.getX(i), n.getZ(i))
    const s = Math.sign(p.getX(i) * n.getX(i) + p.getZ(i) * n.getZ(i)) || 1
    n.setXYZ(i, (p.getX(i) / r) * h * s, n.getY(i), (p.getZ(i) / r) * h * s)
  }
  return g
}

/** Tube with a radius profile. t runs 0..1; `rib` adds fabric bellows. */
export function limb(curve: THREE.Curve<THREE.Vector3>, radius: (t: number, a: number) => number, nt = 160, na = 56, caps = true) {
  const frames = curve.computeFrenetFrames(nt, false)
  const pos: number[] = [], idx: number[] = []
  const c = new THREE.Vector3(), q = new THREE.Vector3()
  for (let i = 0; i <= nt; i++) {
    const t = i / nt
    curve.getPointAt(t, c)
    for (let k = 0; k <= na; k++) {
      const a = (k / na) * Math.PI * 2
      const r = radius(t, a)
      q.copy(c).addScaledVector(frames.normals[i], Math.cos(a) * r).addScaledVector(frames.binormals[i], Math.sin(a) * r)
      pos.push(q.x, q.y, q.z)
    }
  }
  const w = na + 1
  for (let i = 0; i < nt; i++) for (let k = 0; k < na; k++) {
    const a = i * w + k
    idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w)
  }
  if (caps) for (const end of [0, nt]) {
    const base = pos.length / 3
    curve.getPointAt(end / nt, c)
    pos.push(c.x, c.y, c.z)
    for (let k = 0; k <= na; k++) { const o = (end * w + k) * 3; pos.push(pos[o], pos[o + 1], pos[o + 2]) }
    for (let k = 0; k < na; k++) idx.push(base, base + 1 + (end ? k : k + 1), base + 1 + (end ? k + 1 : k))
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  // weld the seam normals
  const n = g.attributes.normal
  for (let i = 0; i <= nt; i++) {
    const a = i * w, b = a + na
    const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b)
    const l = Math.hypot(x, y, z) || 1
    n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l)
  }
  return g
}

export const bellows = (t: number, n: number, depth: number) => Math.pow(Math.abs(Math.sin(t * n * Math.PI)), 0.55) * depth

export const curve = (...p: [number, number, number][]) => new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q)), false, 'centripetal')

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }

/** Smooth interpolation through [x, y] knots (monotone-ish Catmull-Rom). */
export function knots(k: [number, number][]) {
  return (x: number) => {
    if (x <= k[0][0]) return k[0][1]
    const n = k.length - 1
    if (x >= k[n][0]) return k[n][1]
    let i = 0
    while (x > k[i + 1][0]) i++
    const [x0, y0] = k[i], [x1, y1] = k[i + 1]
    const h = x1 - x0
    const m0 = i ? (y1 - k[i - 1][1]) / (x1 - k[i - 1][0]) : (y1 - y0) / h
    const m1 = i + 2 <= n ? (k[i + 2][1] - y0) / (k[i + 2][0] - x0) : (y1 - y0) / h
    const t = (x - x0) / h, t2 = t * t, t3 = t2 * t
    return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m1
  }
}
