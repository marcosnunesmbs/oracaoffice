// Head-and-shoulders pictures of the agents for the sidebar. Each one is the
// agent's own 3D character, rendered once by a single hidden WebGL renderer and
// kept as a data URL (many small canvases would exhaust the WebGL contexts).
import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { build, disposePerson, loadPeople, persona } from './characters'

const SIZE = 112
let renderer: THREE.WebGLRenderer | null = null
const done = new Map<string, Promise<string>>()

function stage() {
  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a7a66', 2.2))
  const key = new THREE.DirectionalLight('#ffffff', 2.4)
  key.position.set(0.8, 1.6, 2)
  scene.add(key)
  return scene
}

async function draw(id: string) {
  const look = persona(id)
  const makers = await loadPeople([look.model])
  renderer ??= new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1)
  renderer.setSize(SIZE, SIZE, false)
  renderer.setClearColor(0x000000, 0)
  const model = build(makers, look)
  // arms down instead of the rest T-pose
  for (const [side, sign] of [['Left', 1], ['Right', -1]] as const) {
    const arm = model.getObjectByName(side + 'Arm')
    if (arm) arm.rotation.z = -sign * 1.28
  }
  const scene = stage()
  scene.add(model)
  model.updateMatrixWorld(true)
  const at = new THREE.Vector3().fromArray(model.userData.landmarks.head.eye)
  at.x = 0
  at.y -= 0.055
  const camera = new THREE.PerspectiveCamera(26, 1, 0.05, 10)
  camera.position.set(at.x + 0.18, at.y + 0.06, at.z + 1.02)
  camera.lookAt(at)
  renderer.render(scene, camera)
  const url = renderer.domElement.toDataURL('image/png')
  disposePerson(model)
  return url
}

export function portrait(id: string) {
  let p = done.get(id)
  if (!p) {
    // one at a time, in request order
    const previous = [...done.values()].at(-1) ?? Promise.resolve('')
    p = previous.catch(() => '').then(() => draw(id))
    done.set(id, p)
  }
  return p
}

export function usePortrait(id: string) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    let live = true
    portrait(id)
      .then((u) => live && setUrl(u))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [id])
  return url
}
