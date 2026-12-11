// 두 게임이 함께 쓰는 화면 효과 도구: 입자에 쓰는 그림, 입자 묶음, 땅 반짝임 셰이더
import * as THREE from 'three'

// ── 입자에 쓰는 그림 (캔버스로 그린다, 파일 없음) ──
export function paint(draw: (c: CanvasRenderingContext2D, s: number) => void) {
  const s = 64
  const cv = document.createElement('canvas')
  cv.width = cv.height = s
  draw(cv.getContext('2d')!, s)
  return new THREE.CanvasTexture(cv)
}
let dot: THREE.Texture | null = null, star: THREE.Texture | null = null, bubble: THREE.Texture | null = null
/** 가장자리가 부드러운 동그라미 */
export const softDot = () => (dot ??= paint((c, s) => {
  const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g; c.fillRect(0, 0, s, s)
}))
/** 네 갈래로 빛이 뻗는 반짝임 */
export const sparkle = () => (star ??= paint((c, s) => {
  const h = s / 2
  const g = c.createRadialGradient(h, h, 0, h, h, h * 0.5)
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g; c.fillRect(0, 0, s, s)
  for (const [w, t] of [[h, 2.2], [2.2, h]]) {
    const r = c.createRadialGradient(h, h, 0, h, h, h)
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = r
    c.beginPath(); c.ellipse(h, h, w, t, 0, 0, Math.PI * 2); c.fill()
  }
}))
/** 공기방울: 속은 비치고 테두리와 반짝이는 점만 보인다 */
export const bubbleTex = () => (bubble ??= paint((c, s) => {
  const h = s / 2
  const g = c.createRadialGradient(h, h, h * 0.45, h, h, h * 0.94)
  g.addColorStop(0, 'rgba(210,245,255,0.10)'); g.addColorStop(0.8, 'rgba(225,250,255,0.55)'); g.addColorStop(0.93, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g; c.beginPath(); c.arc(h, h, h, 0, Math.PI * 2); c.fill()
  c.fillStyle = 'rgba(255,255,255,0.95)'
  c.beginPath(); c.ellipse(h * 0.66, h * 0.62, h * 0.2, h * 0.12, -0.7, 0, Math.PI * 2); c.fill()
}))

// ── 입자 묶음: 크기와 색을 입자마다 따로 줄 수 있는 점 ──
export interface Pool {
  n: number; next: number
  pos: Float32Array; vel: Float32Array; size: Float32Array; tint: Float32Array
  life: Float32Array; span: Float32Array; base: Float32Array
  geo: THREE.BufferGeometry; mat: THREE.ShaderMaterial
}
export function makePool(n: number, map: THREE.Texture, blending: THREE.Blending, maxPx: number): Pool {
  const pos = new Float32Array(n * 3).fill(-999), size = new Float32Array(n), tint = new Float32Array(n * 4)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1))
  geo.setAttribute('tint', new THREE.BufferAttribute(tint, 4))
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, scale: { value: 600 }, maxPx: { value: maxPx } },
    vertexShader: `
      attribute float size; attribute vec4 tint; varying vec4 vTint; uniform float scale; uniform float maxPx;
      void main() {
        vTint = tint;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float d = max(0.1, -mv.z);
        // 카메라 코앞의 입자는 화면을 가리지 않게 크기를 묶고 흐리게 한다
        gl_PointSize = min(size * scale / d, maxPx);
        vTint.a *= smoothstep(1.2, 4.0, d);
      }`,
    fragmentShader: `
      uniform sampler2D map; varying vec4 vTint;
      void main() {
        vec4 c = texture2D(map, gl_PointCoord) * vTint;
        if (c.a < 0.01) discard;
        gl_FragColor = c;
      }`,
    transparent: true, depthWrite: false, blending,
  })
  return { n, next: 0, pos, vel: new Float32Array(n * 3), size, tint, life: new Float32Array(n), span: new Float32Array(n), base: new Float32Array(n), geo, mat }
}
/** 입자 하나를 내보낸다 (가장 오래된 자리를 다시 쓴다) */
export function emit(p: Pool, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, r = 1, g = 1, b = 1) {
  const i = (p.next = (p.next + 1) % p.n)
  p.pos.set([x, y, z], i * 3)
  p.vel.set([vx, vy, vz], i * 3)
  p.life[i] = p.span[i] = life
  p.base[i] = size
  p.tint.set([r, g, b, 0], i * 4)
}
export function flush(p: Pool, scale: number) {
  p.geo.attributes.position.needsUpdate = true
  p.geo.attributes.size.needsUpdate = true
  p.geo.attributes.tint.needsUpdate = true
  p.mat.uniforms.scale.value = scale
}
export const rnd = (a: number, b: number) => a + Math.random() * (b - a)
/** 화면 높이(픽셀)와 시야각으로, 크기 1 인 입자가 거리 1 에서 몇 픽셀인지 */
export const pointScale = (gl: THREE.WebGLRenderer, cam: THREE.Camera) =>
  (gl.domElement.height * 0.5) / Math.tan(THREE.MathUtils.degToRad((cam as THREE.PerspectiveCamera).fov / 2))

// ── 땅 반짝임: 지형 재질에 덧붙이는 셰이더 ──
/**
 * 눈 결정(또는 이슬)이 햇빛을 튕겨 내듯, 보는 각도가 바뀌면 자잘한 점들이 번갈아 반짝인다.
 * minY 보다 높은 땅에만 나온다. amount.value 로 세기를 바꾼다.
 */
export function makeGlitter(minY: number) {
  const amount = { value: 1 }
  const patch = (shader: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }) => {
    shader.uniforms.uGlit = amount
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWp; uniform float uGlit;
        float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vWp.y > ${minY.toFixed(2)} && uGlit > 0.0) {
          float gd = length(cameraPosition - vWp);
          // 멀리서는 끄고, 카메라 코앞에서도 점이 크게 번지지 않게 줄인다
          float gf = (1.0 - smoothstep(12.0, 42.0, gd)) * smoothstep(2.5, 8.0, gd);
          if (gf > 0.0) {
            vec2 gp = vWp.xz * 22.0;
            vec2 id = floor(gp);
            float h = gHash(id);
            vec3 vd = normalize(cameraPosition - vWp);
            float tw = sin(h * 6283.0 + dot(vd, vec3(gHash(id + 7.3), gHash(id + 3.1), gHash(id + 11.7))) * 70.0);
            float s = step(0.9, h) * smoothstep(0.72, 1.0, tw) * smoothstep(0.5, 0.15, length(fract(gp) - 0.5));
            totalEmissiveRadiance += vec3(1.0, 0.97, 0.9) * s * 1.4 * gf * uGlit;
          }
        }`)
  }
  return { amount, patch }
}

// ── 비쳐 보이기: 카메라와 주인공 사이를 가리는 나무·바위에 구멍을 낸다 ──
/**
 * 주인공이 화면에서 보이는 자리 둘레로, 주인공보다 카메라에 가까운 면만 점점이 비워서 반투명처럼 보이게 한다.
 * (진짜 투명이 아니라 촘촘한 점 무늬라서 그리는 순서 문제가 없고, 그림자는 그대로 남는다.)
 * 매 프레임 `aimSeeThrough` 로 주인공의 자리를 알려 주고, 가릴 수 있는 재질에 `ref={seeThrough}` 를 단다.
 */
const seeHero = { value: new THREE.Vector3(0, 0, 1e6) }, seeR = { value: 0.2 }
const seeTmp = new THREE.Vector3()
/** 주인공의 세계 좌표와 화면에서 뚫을 반지름(시야 높이의 절반을 1 로 볼 때의 tan 값) */
export function aimSeeThrough(camera: THREE.Camera, x: number, y: number, z: number, radius: number) {
  camera.updateMatrixWorld()
  seeTmp.set(x, y, z).applyMatrix4(camera.matrixWorldInverse)
  // 셰이더의 vViewPosition 과 부호를 맞춘다 (카메라 앞이 +z)
  seeHero.value.set(-seeTmp.x, -seeTmp.y, -seeTmp.z)
  seeR.value = radius
}
export function seeThrough(m: THREE.Material | null) {
  if (!m || m.userData.see) return
  m.userData.see = true
  m.customProgramCacheKey = () => 'see-through'
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSeeHero = seeHero
    sh.uniforms.uSeeR = seeR
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSeeHero; uniform float uSeeR;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (vViewPosition.z > 0.0 && vViewPosition.z < uSeeHero.z - 0.6) {
          float sd = length(vViewPosition.xy / vViewPosition.z - uSeeHero.xy / uSeeHero.z);
          // 가운데는 거의 다 비우고(윤곽만 조금 남긴다) 가장자리로 갈수록 채운다
          float keep = mix(0.14, 1.0, smoothstep(uSeeR * 0.45, uSeeR, sd));
          vec2 sp = floor(gl_FragCoord.xy);
          float dither = fract(52.9829189 * fract(dot(sp, vec2(0.06711056, 0.00583715))));
          if (keep < dither) discard;
        }`)
    m.needsUpdate = true
  }
}
