import * as THREE from 'three'
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js'
import earthUrl from '../assets/tex/earth_atmos_2048.jpg'
import cloudUrl from '../assets/tex/earth_clouds_1024.png'
import specUrl from '../assets/tex/earth_specular_2048.jpg'
import moonUrl from '../assets/tex/moon.jpg'
import moonHUrl from '../assets/tex/moonh.jpg'

const load = (l: THREE.TextureLoader, url: string, srgb = false) => {
  const t = l.load(url)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  t.wrapS = THREE.RepeatWrapping
  return t
}

export function buildEarth(l: THREE.TextureLoader) {
  const root = new THREE.Group()
  const sun = new THREE.Vector3(-0.45, 0.75, 0.25).normalize()
  const vs = `varying vec2 vUv; varying vec3 vN; varying vec3 vP;
    void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`
  const uniforms = { day: { value: load(l, earthUrl, true) }, cl: { value: load(l, cloudUrl) }, sp: { value: load(l, specUrl) }, sun: { value: sun }, t: { value: 0 } }
  const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), new THREE.ShaderMaterial({
    uniforms, vertexShader: vs,
    fragmentShader: `uniform sampler2D day,cl,sp; uniform vec3 sun; uniform float t; varying vec2 vUv; varying vec3 vN,vP;
      void main(){ vec3 n=normalize(vN), v=normalize(cameraPosition-vP);
        float d=dot(n,sun), l=smoothstep(-.12,.75,d);
        vec3 c=texture2D(day,vUv).rgb; float w=texture2D(sp,vUv).r;
        vec2 cu=vUv+vec2(t*.0016,0.); float k=texture2D(cl,cu).a*texture2D(cl,cu).r; float ks=texture2D(cl,cu+vec2(.003,-.003)).a;
        c*=1.-ks*.35; c+=vec3(1.,.95,.88)*pow(max(dot(reflect(-sun,n),v),0.),34.)*w*.5;
        c=mix(c,vec3(1.),clamp(k*1.15,0.,1.));
        float f=pow(1.-max(dot(n,v),0.),2.6);
        c=c*l*1.35+vec3(.2,.5,1.)*f*1.25*smoothstep(-.25,.5,d);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }))
  const air = new THREE.Mesh(new THREE.SphereGeometry(1.045, 128, 96), new THREE.ShaderMaterial({
    uniforms: { sun: { value: sun } }, vertexShader: vs, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    fragmentShader: `uniform vec3 sun; varying vec3 vN,vP; void main(){ vec3 n=normalize(vN), v=normalize(cameraPosition-vP);
      float f=smoothstep(0.,.3,-dot(n,v)); float d=smoothstep(-.35,.6,dot(n,sun));
      vec3 c=mix(vec3(.12,.36,1.),vec3(.65,.86,1.),f*d); gl_FragColor=vec4(c*pow(f,2.2)*d*1.5,pow(f,2.)*d); }`,
  }))
  globe.rotation.set(-0.85, 2.2, 0)
  root.add(globe, air)
  return { root, tick: (t: number) => { uniforms.t.value = t; globe.rotation.y = 2.2 + t * 0.008 } }
}

export function buildMoon(l: THREE.TextureLoader) {
  const root = new THREE.Group()
  const uniforms = { map: { value: load(l, moonUrl, true) }, h: { value: load(l, moonHUrl) }, sun: { value: new THREE.Vector3(-0.72, 0.66, 0.12).normalize() } }
  const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 120), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec2 vUv; varying vec3 vN,vT,vB; void main(){ vUv=uv; mat3 m=mat3(modelMatrix);
      vN=normalize(m*normal); vec3 t=cross(vec3(0.,1.,0.),normal); vT=normalize(m*(length(t)<.001?vec3(1.,0.,0.):t)); vB=cross(vN,vT);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D map,h; uniform vec3 sun; varying vec2 vUv; varying vec3 vN,vT,vB;
      void main(){ vec2 e=vec2(1./2048.,1./1024.);
        float hx=texture2D(h,vUv+vec2(e.x,0.)).r-texture2D(h,vUv-vec2(e.x,0.)).r, hy=texture2D(h,vUv+vec2(0.,e.y)).r-texture2D(h,vUv-vec2(0.,e.y)).r;
        vec3 n=normalize(normalize(vN)-vT*hx*9.-vB*hy*9.);
        float d=max(dot(n,sun),0.)*smoothstep(-.05,.25,dot(vN,sun));
        vec3 c=texture2D(map,vUv).rgb; c=pow(c,vec3(1.35)); gl_FragColor=vec4(c*(d*1.05+.006),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }))
  globe.rotation.set(0.25, -1.75, 0)
  root.add(globe)
  return { root, tick: (t: number) => { globe.rotation.y = -1.75 + t * 0.006 } }
}

export function buildStars(n = 2600) {
  const pos = new Float32Array(n * 3), s = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    pos.set([(Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, -12 - Math.random() * 24], i * 3)
    s[i] = Math.pow(Math.random(), 7) * 3 + 0.7
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1))
  const u = { a: { value: 0 }, off: { value: 0 }, t: { value: 0 }, dpr: { value: 1 } }
  const p = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `attribute float s; uniform float off,t,dpr; varying float vA; void main(){ vec3 p=position; p.y=mod(p.y+off*(1.+s*.25)+30.,60.)-30.;
      vA=.45+.55*sin(t*.7+position.x*9.)*sin(t*.4+position.y*5.); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); gl_PointSize=s*1.25*dpr; }`,
    fragmentShader: `uniform float a; varying float vA; void main(){ float d=length(gl_PointCoord-.5); float k=smoothstep(.5,.1,d)*a*(.35+.65*abs(vA)); gl_FragColor=vec4(vec3(.93,.95,1.)*1.,k); }`,
  }))
  p.frustumCulled = false
  return { root: p, u }
}

/** Weightless liquid, sculpted once with marching cubes, lit like glass on a white cyclorama. */
export function buildBubbles() {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, a: { value: 1 } },
    vertexShader: `uniform float t; varying vec3 vN,vV; void main(){ vec3 p=position; p+=normal*(sin(p.x*5.+t*.7)+sin(p.y*6.-t*.5))*.008;
      vec4 m=modelViewMatrix*vec4(p,1.); vN=normalize(normalMatrix*normal); vV=normalize(-m.xyz); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `uniform float a; varying vec3 vN,vV; void main(){ vec3 n=normalize(vN), v=normalize(vV); if(dot(n,v)<0.) n=-n; float f=1.-max(dot(n,v),0.);
      vec3 r=reflect(-v,n);
      float soft=smoothstep(.62,.9,dot(r,normalize(vec3(-.5,.75,.5)))); float strip=smoothstep(.05,.0,abs(r.x-.55))*smoothstep(-.1,.5,r.y);
      float edge=smoothstep(.55,.86,f)*(1.-smoothstep(.93,1.,f)); float band=smoothstep(.3,.55,f)*(1.-smoothstep(.55,.75,f));
      vec3 c=mix(vec3(.62,.63,.67),vec3(1.),clamp(soft+strip+band*.6+smoothstep(.9,1.,f),0.,1.));
      float k=edge*.62+soft*.85+strip*.7+band*.28+.05; gl_FragColor=vec4(c,clamp(k,0.,1.)*a); }`,
  })
  const root = new THREE.Group()
  const blob = (balls: [number, number, number][], x: number, y: number, z: number, s: number) => {
    const mc = new MarchingCubes(72, new THREE.MeshBasicMaterial(), false, false, 60000)
    mc.isolation = 70
    for (const [bx, by, k] of balls) mc.addBall(bx, by, 0.5, k, 12)
    mc.update()
    const g0 = mc.geometry
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', g0.attributes.position.clone())
    g.setAttribute('normal', g0.attributes.normal.clone())
    if (g0.index) g.setIndex(g0.index.clone())
    g.setDrawRange(g0.drawRange.start, g0.drawRange.count)
    const o = new THREE.Mesh(g, mat); o.frustumCulled = false; o.position.set(x, y, z); o.scale.setScalar(s)
    o.userData = { x, y }
    root.add(o)
  }
  blob([[0.3, 0.7, 1.5], [0.42, 0.42, 1.1], [0.62, 0.68, 1.6], [0.72, 0.42, 0.4]], -0.36, 1.0, -1, 1.5)
  blob([[0.34, 0.32, 1.9], [0.66, 0.58, 2.6], [0.4, 0.66, 0.35]], 0.74, -0.74, 1.4, 2.0)
  blob([[0.5, 0.5, 1.2]], 0.62, 0.74, -2, 0.6)
  blob([[0.42, 0.5, 0.9], [0.6, 0.55, 0.7]], -0.93, -0.5, 1, 0.7)
  return { root, mat }
}
