// Dev-only gallery of the character bases, nine per page (?page=0..3). ?variation=1, ?extras=1
// and ?sit=1 exercise the same makers, accessories and poses as the office.
import { Suspense, use, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { MODELS, preset, type Model } from '../server/avatar'
import { build, loadPeople, variation } from '../src/characters'
import { animate, BONES } from '../src/motion'

const params = new URLSearchParams(location.search)
const PER_PAGE = 9
const page = MODELS.slice(Number(params.get('page') ?? 0) * PER_PAGE).slice(0, PER_PAGE)
function One({ model, index }: { model: Model; index: number }) {
  const makers = use(loadPeople(page))
  const person = useMemo(() => {
    const a = params.has('variation') ? variation(model) : preset(model)
    if (params.has('extras')) {
      if (model === 'rider') a.options.helmet = 'none'
      a.options.glasses = ['round', 'square', 'sun'][index % 3]
      a.options.watch = index % 2 ? 'digital' : 'analog'
    }
    const g = build(makers, a)
    const bones = Object.fromEntries(BONES.map(n => [n, g.getObjectByName(n)!]))
    const sit = params.has('sit') ? 1 : 0
    animate(bones, { sit, low: 0, walk: 0 }, sit ? 'type' : 'chat', 0, 1, 0, null)
    return g
  }, [makers, model, index])
  return <primitive object={person} position={[(index - (page.length - 1) / 2) * 1.08, 0, 0]} />
}

createRoot(document.getElementById('root')!).render(
  <Canvas camera={{ position: [0, 1.15, 7.5], fov: 28 }}>
    <hemisphereLight intensity={1.8} args={['#fff', '#667']} />
    <directionalLight position={[3, 6, 8]} intensity={1.6} />
    <OrbitControls target={[0, 0.95, 0]} />
    <Suspense fallback={null}>
      {page.map((model, index) => <One key={model} model={model} index={index} />)}
    </Suspense>
  </Canvas>,
)
