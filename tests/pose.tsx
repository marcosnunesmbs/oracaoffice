// Dev-only gallery of every gesture: npm run dev, then open /tests/pose.html
// (?pulses=1 forces periodic gestures such as waving or sipping).
import { Suspense, use, useMemo, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas, useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { build, loadPeople, persona } from '../src/characters'
import { animate, BONES, debug, TYPE, type Bones, type Body } from '../src/motion'

debug.pulses = new URLSearchParams(location.search).has('pulses')
for (const k of Object.keys(TYPE) as (keyof typeof TYPE)[]) {
  const v = new URLSearchParams(location.search).get(k)
  if (v !== null) TYPE[k] = Number(v) // tuning: ?only=type&arm=-1&fore=-1.4
}
const only = new URLSearchParams(location.search).get('only')
const CASES: [string, string, 'sit' | 'low' | 'stand', any][] = [
  ['type', 'type', 'sit', null], ['ask', 'ask', 'sit', null], ['sleep', 'sleep', 'sit', null], ['relax', 'relax', 'sit', null],
  ['game', 'game', 'low', null], ['coffee', 'coffee', 'stand', null], ['order', 'order', 'stand', null], ['pingpong', 'pingpong', 'stand', null],
  ['read', 'read', 'stand', null], ['write', 'write', 'stand', null], ['walk', 'walk', 'stand', null],
  ['fala', 'chat', 'stand', { talking: true, laughing: false, waving: false }],
  ['escuta', 'chat', 'stand', { talking: false, laughing: false, waving: false }],
  ['risada', 'chat', 'stand', { talking: true, laughing: true, waving: false }],
  ['aceno', 'chat', 'stand', { talking: false, laughing: false, waving: true }],
]
function One({ i }: { i: number }) {
  const [label, act, pose, social] = CASES[i]
  const look = useMemo(() => persona('pose-' + i), [i])
  const makers = use(loadPeople([look.model]))
  const model = useMemo(() => build(makers, look), [makers, look])
  const bones = useMemo(() => Object.fromEntries(BONES.map((n) => [n, model.getObjectByName(n)!])), [model]) as Bones
  const body = useRef<Body>({ sit: pose === 'stand' ? 0 : 1, low: pose === 'low' ? 1 : 0, walk: act === 'walk' ? 1 : 0 })
  useFrame((s, dt) => animate(bones, body.current, act as any, s.clock.elapsedTime, Math.min(dt, 0.1), i * 13, social))
  const x = only ? 0 : (i % 8) * 1.6 - 5.6, z = only ? 0 : Math.floor(i / 8) * -2.6
  return (
    <group position={[x, 0, z]}>
      <primitive object={model} />
      {act === 'type' && (
        <group>
          <mesh position={[0, 0.74, 0.65]}><boxGeometry args={[1.45, 0.07, 0.68]} /><meshStandardMaterial color="#b89b72" /></mesh>
          <mesh position={[0, 0.8, 0.7]}><boxGeometry args={[0.34, 0.02, 0.23]} /><meshStandardMaterial color="#222" /></mesh>
        </group>
      )}
      {pose !== 'stand' && <mesh position={[0, pose === 'low' ? 0.12 : 0.22, -0.05]}><boxGeometry args={[0.5, pose === 'low' ? 0.24 : 0.44, 0.5]} /><meshStandardMaterial color="#556" /></mesh>}
      <Html position={[0, 2.05, 0]} center><div style={{ color: 'white', font: '12px sans-serif', background: '#0008', padding: '2px 5px' }}>{label}</div></Html>
    </group>
  )
}
createRoot(document.getElementById('root')!).render(
  <Canvas
    camera={{ position: only ? [2.6, 1.3, 1.2] : [0, 2.4, 7.4], fov: 45 }}
    onCreated={({ camera }) => (only ? camera.lookAt(0, 0.95, 0.5) : camera.lookAt(0, 0.6, -1.3))}
  >
    <hemisphereLight intensity={1.8} args={['#fff', '#667']} />
    <directionalLight position={[3, 6, 8]} intensity={1.6} />
    <Suspense fallback={null}>{CASES.map((c, i) => (only && c[0] !== only ? null : <One key={i} i={i} />))}</Suspense>
  </Canvas>,
)
