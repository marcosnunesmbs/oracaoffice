// Dev-only gallery of what the office cats do when clicked: npm run dev, then open
// /tests/cats.html. Each cat plays both of its actions in a loop; ?t=1.5 freezes
// every action at that second (for screenshots), ?act=roll shows a single action.
import { Suspense, useEffect, useMemo, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas, useFrame } from '@react-three/fiber'
import { Html, OrbitControls, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { clone as cloneRig } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { CAT_ACTS, CAT_SPECS, catRig, playCatAct, type CatAct } from '../src/cat-acts'
import { CAT_MODELS, type CatModel } from '../src/world'

const params = new URLSearchParams(location.search)
const frozen = params.has('t') ? Number(params.get('t')) : null
const only = params.get('act')
const SHOWS = CAT_MODELS.flatMap((m) => CAT_ACTS[m].map((a): [CatModel, CatAct] => [m, a])).filter(([, a]) => !only || a === only)
const H = 0.12 // roll pivot height, as in the office

function Cat({ model: name, act, x }: { model: CatModel; act: CatAct; x: number }) {
  const { scene, animations } = useGLTF('/kit/' + name + '.glb')
  const model = useMemo(() => cloneRig(scene), [scene])
  const rig = useMemo(() => catRig(model), [model])
  const mixer = useMemo(() => new THREE.AnimationMixer(model), [model])
  const spec = CAT_SPECS[act]
  useEffect(() => {
    const clip = animations.find((c) => c.name.toLowerCase() === spec.clip) || animations.find((c) => c.name === 'Idle')!
    mixer.clipAction(clip).play()
    return () => void mixer.stopAllAction()
  }, [mixer, animations, spec.clip])
  const pivot = useRef<THREE.Group>(null!)
  const body = useRef<THREE.Group>(null!)
  useFrame((s, dt) => {
    const t = frozen ?? s.clock.elapsedTime % (spec.duration + 0.8)
    rig.reset()
    if (frozen !== null) mixer.setTime(frozen)
    else mixer.update(Math.min(dt, 0.1))
    const move = playCatAct(rig, act, t)
    pivot.current.rotation.z = move.roll ?? 0
    body.current.rotation.y = move.spin ?? 0
    body.current.position.set(move.around?.[0] ?? 0, 0, move.around?.[1] ?? 0)
  })
  return (
    <group position={[x, 0, 0]}>
      <group ref={body}>
        <group rotation-y={0.9}>
        <group ref={pivot} position-y={H}>
          <primitive object={model} position-y={-H} />
        </group>
        </group>
      </group>
      <Html position={[0, -0.12, 0]} center style={{ color: '#ddd', font: '12px sans-serif', whiteSpace: 'nowrap' }}>
        {name.replace('-cat', '')} · {act}
      </Html>
    </group>
  )
}

function Gallery() {
  const gap = 0.75
  return (
    <Canvas orthographic camera={{ position: [((SHOWS.length - 1) * gap) / 2, 0.6, 5], zoom: Math.min(260, innerWidth / (SHOWS.length * gap + 0.4)) }}>
      <hemisphereLight args={['#fffbee', '#6b7280']} intensity={1.8} />
      <directionalLight position={[3, 5, 4]} intensity={1.6} />
      <gridHelper args={[20, 40, '#444', '#333']} />
      <Suspense fallback={null}>
        {SHOWS.map(([m, a], i) => (
          <Cat key={m + a} model={m} act={a} x={i * gap} />
        ))}
      </Suspense>
      <OrbitControls target={[((SHOWS.length - 1) * gap) / 2, 0.15, 0]} />
    </Canvas>
  )
}
createRoot(document.getElementById('root')!).render(<Gallery />)
