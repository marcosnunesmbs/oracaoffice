import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { catalog, type Avatar } from '../server/avatar'

// Batch the small parts of each accessory into a single vertex-colored mesh.
function accessory(name: string) {
  const parts: THREE.BufferGeometry[] = []
  function add(geo: THREE.BufferGeometry, hex: string, x: number, y: number, z: number) {
    const g = geo.index ? geo.toNonIndexed() : geo
    g.deleteAttribute('uv')
    const colors = new Float32Array(g.attributes.position.count * 3)
    const color = new THREE.Color(hex)
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i)
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    parts.push(g.translate(x, y, z))
  }
  function box(w: number, h: number, d: number, hex: string, x: number, y: number, z: number) {
    add(new THREE.BoxGeometry(w, h, d), hex, x, y, z)
  }
  function mesh() {
    const m = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true }))
    m.name = name
    return m
  }
  return { add, box, mesh }
}

export function accessories(g: THREE.Group, { model, options, colors }: Avatar) {
  if (options.glasses !== 'none') {
    const { eye, pivot } = g.userData.landmarks.head
    const { box, add, mesh } = accessory('glasses')
    const frame = colors.frame
    // a model without a head-size slider (a closed helm) keeps its head as made
    const scale = Number(options.headSize ?? 1)
    const x = eye[0] / scale
    for (const sign of [-1, 1]) {
      const center = sign * x
      if (options.glasses === 'round') {
        add(new THREE.TorusGeometry(0.032, 0.004, 6, 20), frame, center, 0, 0)
      } else {
        for (const edge of [-1, 1]) {
          box(0.069, 0.006, 0.007, frame, center, edge * 0.023, 0)
          box(0.006, 0.047, 0.007, frame, center + edge * 0.032, 0, 0)
        }
        if (options.glasses === 'sun') box(0.063, 0.045, 0.003, '#192233', center, 0, 0)
      }
      const arm = new THREE.BoxGeometry(0.006, 0.007, 0.12).rotateY(-sign * 0.22)
      add(arm, frame, sign * (x + 0.045), 0.009, -0.058)
    }
    box(2 * x - 0.055, 0.006, 0.007, frame, 0, 0.006, 0)
    const glasses = mesh()
    glasses.scale.setScalar(scale)
    // Each rig marks the eye at a different depth: the catalog has the measured distance.
    const offset = catalog(model).glasses
    glasses.position.set(0, eye[1] - pivot[1], eye[2] - pivot[2] + offset * scale)
    g.getObjectByName('Head')!.add(glasses)
  }
  if (options.watch !== 'none') {
    const { box, add, mesh } = accessory('watch')
    add(new THREE.CylinderGeometry(0.044, 0.044, 0.031, 14).rotateZ(Math.PI / 2), colors.strapWatch, 0, 0, 0)
    if (options.watch === 'digital') {
      box(0.047, 0.045, 0.015, '#212329', 0, 0, 0.042)
      box(0.028, 0.009, 0.002, '#8edec9', 0, 0, 0.05)
    } else {
      add(new THREE.CylinderGeometry(0.024, 0.024, 0.014, 16).rotateX(Math.PI / 2), '#ece3ce', 0, 0, 0.042)
      box(0.004, 0.017, 0.002, '#242327', 0, 0.007, 0.05)
      box(0.014, 0.004, 0.002, '#242327', 0.005, 0, 0.05)
    }
    const watch = mesh()
    watch.position.x = model === 'casual' ? -0.003 : -0.022
    if (model === 'casual' || model === 'rider') watch.scale.setScalar(1.15)
    g.getObjectByName('LeftHand')!.add(watch)
  }
}
