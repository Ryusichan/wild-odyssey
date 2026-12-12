import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { FLOP, bear, player, world } from '../game/world'
import { Bear } from './Bear'
import { Ambient } from './Ambient'
import { Deer, Fox, Rabbit, Rat, Salmon, Wolf } from './Wildlife'

function Butterfly() {
  const ref = useRef<THREE.Group>(null!)
  const l = useRef<THREE.Mesh>(null!)
  const r = useRef<THREE.Mesh>(null!)
  useFrame(({ clock }) => {
    const b = world.butterfly
    ref.current.visible = b.on
    ref.current.position.set(b.x, b.y, b.z)
    const flap = Math.sin(clock.elapsedTime * 22) * 1.1
    l.current.rotation.z = flap
    r.current.rotation.z = -flap
  })
  return (
    <group ref={ref}>
      {[l, r].map((w, i) => (
        <mesh key={i} ref={w}>
          <planeGeometry args={[0.5, 0.36]} />
          <meshBasicMaterial color={i ? '#ffd43b' : '#ffa94d'} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  )
}

function Bees() {
  const ref = useRef<THREE.Points>(null!)
  const geo = useMemo(() => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3)), [])
  useFrame(({ clock }) => {
    const s = world.bees
    ref.current.visible = s.on
    if (!s.on) return
    const pos = geo.attributes.position as THREE.BufferAttribute
    const t = clock.elapsedTime
    for (let i = 0; i < 16; i++)
      pos.setXYZ(i, s.x + Math.sin(t * 9 + i * 1.7) * 0.7, s.y + Math.sin(t * 11 + i) * 0.5, s.z + Math.cos(t * 8 + i * 2.3) * 0.7)
    pos.needsUpdate = true
  })
  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <pointsMaterial color="#ffd43b" size={0.16} />
    </points>
  )
}

/** 점검용: 주소에 ?pose=rear(포효) · stand(일어선 채) · cheer(기쁨) · swipe(앞발) · roll(구르기) · scratch(등 긁기) · nap(낮잠) · wallow(진흙 목욕) · dizzy(어지러움) · flop(철퍼덕) 를 붙이면 그 자세로 멈춰 있다 */
const POSE = new URLSearchParams(location.search).get('pose')

export function Animals() {
  return (
    <>
      <Bear
        a={player}
        shade={1}
        anim={() => ({ scale: bear().scale, swipe: POSE === 'swipe' ? 0.17 : player.swipeT, roar: POSE === 'rear' ? 0.9 : POSE === 'stand' ? 0.2 : player.roarT, eat: player.eatT, cheer: POSE === 'cheer' ? 1 : player.cheer, swim: player.swimming, blink: player.invuln > 0, snap: !!POSE, roll: POSE === 'roll' ? 0.9 : player.roll && !player.sled ? player.rollA : null, wallow: POSE === 'wallow' || player.wallow > 0.25, dizzy: POSE === 'dizzy' ? 1 : player.dizzy > FLOP ? 1 : 0, flop: POSE === 'flop' || (player.dizzy > 0.3 && player.dizzy <= FLOP), scratch: POSE === 'scratch' ? 1 : player.scratch, nap: POSE === 'nap' || player.nap || (player.roll && player.sled), mud: player.mud })}
      />
      <Bear a={world.mother} shade={0.82} anim={() => ({ scale: 1.35, roar: world.mother.roarT, cheer: world.mother.cheer, nap: world.momNap })} />
      <Bear a={world.rival} shade={0.5} anim={() => ({ scale: 1.6, roar: world.rival.roarT })} />
      {world.wolves.map((w, i) => <Wolf key={i} a={w} />)}
      {world.deer.map((d, i) => <Deer key={i} a={d} i={i} />)}
      {world.rabbits.map((r, i) => <Rabbit key={i} a={r} />)}
      {world.foxes.map((f, i) => <Fox key={i} a={f} />)}
      {world.rats.map((r, i) => <Rat key={i} a={r} />)}
      {world.salmon.map((_, i) => <Salmon key={i} i={i} />)}
      <Ambient />
      <Butterfly />
      <Bees />
    </>
  )
}
