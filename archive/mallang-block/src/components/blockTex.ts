import * as THREE from 'three'

let tex: THREE.CanvasTexture | null = null

/** 모든 블럭이 함께 쓰는 8×8 픽셀 질감 (흰색 바탕 — 재질 색으로 물들인다) */
export function blockTexture() {
  if (tex) return tex
  const n = 8
  const c = document.createElement('canvas')
  c.width = c.height = n
  const g = c.getContext('2d')!
  let seed = 11
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const edge = x === 0 || y === 0 || x === n - 1 || y === n - 1
      const v = edge ? 200 + rnd() * 10 : 243 + rnd() * 12
      g.fillStyle = `rgb(${v},${v},${v})`
      g.fillRect(x, y, 1, 1)
    }
  tex = new THREE.CanvasTexture(c)
  tex.magFilter = THREE.NearestFilter
  tex.minFilter = THREE.NearestFilter
  tex.generateMipmaps = false
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}
