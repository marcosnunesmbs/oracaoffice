import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import {
  AdditiveBlending, BufferGeometry, Color, DataTexture, Float32BufferAttribute, Group,
  InstancedMesh, LinearFilter, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, Vector3,
  type Curve,
} from 'three'
import type { Rect } from './world'
import { cityEntrance, DOOR_WIDTH, STREET_LEVEL, streetZ } from './city-layout'
import { skyAt, type CityTimeMode } from './sky-time'
import { useOccluder } from './occlusion.tsx'
import { buildDistrict, cityTraffic, isDistrictBuilding, type Placement } from './district-layout'
import { DistrictSurfaces, loopRoute } from './district-scene'

const QUARTER_TURN = Math.PI / 2
function CityBuilding({ scene, at, yaw = 0 }: { scene: Group; at: [number, number]; yaw?: number }) {
  const model = useMemo(() => scene.clone(), [scene])
  const ref = useRef<Group>(null)
  useOccluder(ref, [model])
  return (
    <group ref={ref} position={[at[0], 0, at[1]]} rotation-y={yaw}>
      <primitive object={model} />
    </group>
  )
}

function CityInstances({ name, positions }: { name: string; positions: Placement[] }) {
  const { scene } = useGLTF('/kit/' + name + '.glb')
  return <InstanceModel scene={scene} positions={positions} />
}

function InstanceModel({ scene, positions }: { scene: Group; positions: Placement[] }) {
  const parts = useMemo(() => {
    const meshes: Mesh[] = []
    scene.updateMatrixWorld(true)
    scene.traverse((node) => {
      if (node instanceof Mesh) meshes.push(node)
    })
    return meshes
  }, [scene])
  return parts.map((part) => (
    <CityMesh key={part.uuid} part={part} positions={positions} />
  ))
}

function CityMesh({ part, positions }: { part: Mesh; positions: Placement[] }) {
  const mesh = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const instances = mesh.current!
    const placement = new Object3D()
    positions.forEach(([x, z, yaw = 0, y = 0], index) => {
      placement.position.set(x, y, z)
      placement.rotation.y = yaw
      placement.updateMatrix()
      instances.setMatrixAt(index, placement.matrix.multiply(part.matrixWorld))
    })
    instances.instanceMatrix.needsUpdate = true
    instances.computeBoundingSphere()
  }, [part, positions])
  return <instancedMesh ref={mesh} args={[part.geometry, part.material, positions.length]} />
}

// The Polyfork GLBs identify lens faces by their vertex color.
function lensGeometry(scene: Object3D, albedo: string, includes = (_p: Vector3) => true) {
  const vertices: number[] = []
  const lens = new Color(albedo)
  const color = new Color()
  const triangle = [new Vector3(), new Vector3(), new Vector3()]
  scene.updateMatrixWorld(true)
  scene.traverse((node) => {
    if (!(node instanceof Mesh)) return
    const { index, attributes: { position, color: colors } } = node.geometry
    if (!colors) return
    const count = index?.count ?? position.count
    for (let i = 0; i < count; i += 3) {
      const match = triangle.every((point, offset) => {
        const vertex = index ? index.getX(i + offset) : i + offset
        color.fromBufferAttribute(colors, vertex)
        if (Math.abs(color.r - lens.r) + Math.abs(color.g - lens.g) + Math.abs(color.b - lens.b) > 0.012) return false
        return includes(point.fromBufferAttribute(position, vertex).applyMatrix4(node.matrixWorld))
      })
      if (match) for (const { x, y, z } of triangle) vertices.push(x, y, z)
    }
  })
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(vertices, 3))
}

function pavementFalloff() {
  const size = 48
  const data = new Uint8Array(size * size * 4).fill(255)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const radius = Math.hypot((x + 0.5) / size - 0.5, (y + 0.5) / size - 0.5) * 2
      data[(y * size + x) * 4 + 3] = Math.round(255 * Math.max(0, 1 - radius * radius) ** 3)
    }
  }
  const texture = new DataTexture(data, size, size)
  texture.magFilter = texture.minFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

function StreetLighting({ positions, level, falloff }: { positions: Placement[]; level: number; falloff: DataTexture }) {
  const { scene } = useGLTF('/kit/street-lamp.glb')
  const lens = useMemo(() => new Mesh(
    lensGeometry(scene, '#cfc6b9'),
    new MeshBasicMaterial({
      color: '#ffdc9d', transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }),
  ), [scene])
  const pool = useMemo(() => new Mesh(
    new PlaneGeometry(13, 13).rotateX(-QUARTER_TURN).translate(0.54, 0.006, 0),
    new MeshBasicMaterial({ map: falloff, color: '#ffbf72', blending: AdditiveBlending, transparent: true, depthWrite: false }),
  ), [falloff])
  useEffect(() => () => {
    lens.geometry.dispose()
    lens.material.dispose()
    pool.geometry.dispose()
    pool.material.dispose()
  }, [lens, pool])
  useLayoutEffect(() => {
    lens.material.opacity = level
    pool.material.opacity = level * 0.48
  }, [lens, pool, level])
  return (
    <>
      <CityMesh part={lens} positions={positions} />
      <CityMesh part={pool} positions={positions} />
    </>
  )
}

const headlamps: Record<string, { lens: string; front: number; spread: number }> = {
  'yellow-cab': { lens: '#c1b0a1', front: 2.14, spread: 0.58 },
  'city-bus': { lens: '#e8a825', front: 5.39, spread: 0.78 },
  'tokyo-city-taxi': { lens: '#8a9197', front: 1.87, spread: 0.65 },
  'tokyo-kei-van': { lens: '#5b6e8c', front: 1.52, spread: 0.64 },
  'tokyo-delivery-moped': { lens: '#e3edf2', front: 0.37, spread: 0.12 },
  'tokyo-city-tram': { lens: '#f0efec', front: 3.96, spread: 0.22 },
  'retro-boxy-sedan-70s': { lens: '#ecf1cb', front: 2.30, spread: 0.66 },
  'retro-camper-van': { lens: '#f1f2ef', front: 2.19, spread: 0.72 },
  'retro-convertible-60s': { lens: '#ecf1cb', front: 2.47, spread: 0.65 },
  'retro-hatchback-80s': { lens: '#ecf1cb', front: 1.99, spread: 0.63 },
  'retro-muscle-car-60s': { lens: '#ecf1cb', front: 2.30, spread: 0.65 },
  'retro-pickup-truck-70s': { lens: '#ecf1cb', front: 2.30, spread: 0.74 },
  'retro-station-wagon-70s': { lens: '#ecf1cb', front: 2.43, spread: 0.68 },
  'retro-wedge-coupe-80s': { lens: '#afb5bb', front: 2.20, spread: 0.62 },
}

function Headlights({ scene, name, level, falloff }: { scene: Object3D; name: string; level: number; falloff: DataTexture }) {
  const { lens, front, spread } = headlamps[name]
  const geometry = useMemo(() => lensGeometry(scene, lens, (p) => p.z >= front && p.y < 1.5), [scene, lens, front])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <>
      <mesh geometry={geometry}>
        <meshBasicMaterial
          color="#fff1d0" opacity={level} transparent depthWrite={false}
          polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2}
        />
      </mesh>
      {[-spread, spread].map((x) => (
        <mesh key={x} position={[x, 0.009, front + 5.2]} rotation-x={-QUARTER_TURN}>
          <planeGeometry args={[3.4, 13]} />
          <meshBasicMaterial
            map={falloff} color="#fff1d0" blending={AdditiveBlending}
            opacity={level * 0.30} transparent depthWrite={false}
          />
        </mesh>
      ))}
    </>
  )
}

function Vehicle({
  scene,
  name,
  route,
  speed,
  phase,
  lights,
  falloff,
}: {
  scene: Group
  name: string
  route: Curve<Vector3>
  speed: number
  phase: number
  lights: number
  falloff: DataTexture
}) {
  const model = useMemo(() => scene.clone(), [scene])
  const vehicle = useRef<Group>(null)
  const reducedMotion = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)'), [])
  const distance = useMemo(() => route.getLength(), [route])
  const initial = useMemo(() => route.getPointAt(phase), [route, phase])
  const tangent = useMemo(() => new Vector3(), [])
  useFrame(({ clock }) => {
    if (!vehicle.current) return
    const progress = reducedMotion.matches ? phase : (phase + clock.elapsedTime * speed / distance) % 1
    route.getPointAt(progress, vehicle.current.position)
    route.getTangentAt(progress, tangent)
    vehicle.current.rotation.y = Math.atan2(tangent.x, tangent.z)
  })
  return (
    <group
      ref={vehicle}
      position={initial}
    >
      <primitive object={model} />
      {lights > 0 && <Headlights scene={scene} name={name} level={lights} falloff={falloff} />}
    </group>
  )
}

function Tram({ scene, minX, maxX, avenue, lights, falloff }: {
  scene: Group; minX: number; maxX: number; avenue: number; lights: number; falloff: DataTexture
}) {
  const model = useMemo(() => scene.clone(), [scene])
  const tram = useRef<Group>(null)
  const reducedMotion = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)'), [])
  useFrame(({ clock }) => {
    if (!tram.current) return
    const start = minX + 8
    const length = maxX - minX - 16
    const cycle = reducedMotion.matches ? 0.48 : (0.48 + clock.elapsedTime * 6 / length) % 2
    const forward = cycle < 1
    tram.current.position.x = start + (forward ? cycle : 2 - cycle) * length
    tram.current.rotation.y = forward ? QUARTER_TURN : -QUARTER_TURN
  })
  return (
    <group ref={tram} position={[0, 0.012, avenue]} rotation-y={QUARTER_TURN}>
      <primitive object={model} />
      {lights > 0 && <Headlights scene={scene} name="tokyo-city-tram" level={lights} falloff={falloff} />}
    </group>
  )
}

function DistrictModels({ district, fleets, lights, falloff }: {
  district: ReturnType<typeof buildDistrict>
  fleets: ReturnType<typeof cityTraffic>
  lights: number
  falloff: DataTexture
}) {
  const batches = useMemo(() => Object.entries(district.models).map(([name, placements]) => {
    if (!isDistrictBuilding(name)) return { name, foreground: [], instances: placements }
    const foreground: Placement[] = []
    const instances: Placement[] = []
    for (const at of placements) {
      const [x, z] = at
      const nearOffice = Math.abs(x) <= 60 && Math.abs(z - district.avenue) <= 52
      ;(nearOffice ? foreground : instances).push(at)
    }
    return { name, foreground, instances }
  }), [district])
  const routes = useMemo(() => fleets.map((fleet) => ({
    ...fleet, path: loopRoute(fleet.road),
  })), [fleets])
  const names = useMemo(() => [...new Set([
    ...batches.map(({ name }) => name),
    ...routes.flatMap(({ vehicles }) => vehicles),
    'tokyo-city-tram',
  ])], [batches, routes])
  const assets = useGLTF(names.map((name) =>
    '/kit/' + (/^(tokyo|storybook|retro)-/.test(name) ? 'district/' : '') + name + '.glb',
  ))
  const scenes = useMemo(() => Object.fromEntries(names.map((name, i) => [name, assets[i].scene])), [names, assets])
  return (
    <>
      {batches.map(({ name, foreground, instances }) => (
        <group key={name}>
          {foreground.map(([x, z, yaw]) => (
            <CityBuilding key={x + ':' + z} scene={scenes[name]} at={[x, z]} yaw={yaw} />
          ))}
          {!!instances.length && <InstanceModel scene={scenes[name]} positions={instances} />}
        </group>
      ))}
      {routes.map(({ vehicles, path, speed }, i) => vehicles.map((name, j) => (
        <Vehicle
          key={name}
          scene={scenes[name]}
          name={name}
          route={path}
          speed={speed}
          phase={(j / vehicles.length + i * 0.13 + 0.58) % 1}
          lights={lights}
          falloff={falloff}
        />
      )))}
      <Tram
        scene={scenes['tokyo-city-tram']}
        minX={district.minX}
        maxX={district.maxX}
        avenue={district.avenue}
        lights={lights}
        falloff={falloff}
      />
    </>
  )
}

export function City({ bounds, dark, timeMode }: { bounds: Rect; dark: boolean; timeMode: CityTimeMode }) {
  const [lights, setLights] = useState(() => skyAt(new Date(), timeMode).streetLights)
  const falloff = useMemo(pavementFalloff, [])
  useEffect(() => () => falloff.dispose(), [falloff])
  const lastSample = useRef({ second: -1, mode: timeMode })
  useFrame(() => {
    const second = timeMode === 'clock' ? Math.floor(Date.now() / 1000) : 0
    if (second === lastSample.current.second && timeMode === lastSample.current.mode) return
    lastSample.current = { second, mode: timeMode }
    setLights(skyAt(new Date(second * 1000), timeMode).streetLights)
  })
  const [left, back, right, front] = bounds
  const radius = Math.max(64, Math.ceil((right + 40) / 8) * 8)
  const road = streetZ(back)
  const entrance = cityEntrance(bounds)
  const rise = -STREET_LEVEL
  const approach = entrance.z - entrance.sidewalk
  const district = useMemo(() => buildDistrict([left, back, right, front]), [left, back, right, front])
  const fleets = useMemo(() => cityTraffic([left, back, right, front]), [left, back, right, front])
  const avenueSurface = useMemo(() => [{
    x: 0, z: road, width: district.maxX - district.minX, depth: 8,
  }], [district.minX, district.maxX, road])
  const blocks = useMemo(() => {
    const models: Record<string, Placement[]> = {}
    const add = (name: string, x: number, z: number, yaw = 0) => {
      ;(models[name] ??= []).push([x, z, yaw])
    }
    for (let x = -radius + 4; x < radius; x += 8) {
      add('street-tile', x, road, QUARTER_TURN)
    }
    for (let x = -radius + 2; x < radius; x += 4) {
      add('sidewalk-tile', x, road + 6)
      add('sidewalk-tile', x, road - 6, Math.PI)
      add('sidewalk-tile', x, road + 10)
    }
    for (let x = -radius + 8; x < radius; x += 16) {
      add('street-tree', x - 4, road + 8, QUARTER_TURN)
      add('park-bench', x, road + 8)
      add('street-lamp', x + 4, road + 6, QUARTER_TURN)
      add('street-lamp', x - 4, road - 6, -QUARTER_TURN)
    }
    for (const side of [left, right]) {
      const direction = Math.sign(side)
      const edge = Math.round((side + direction * 7) / 4) * 4
      for (let z = Math.ceil(back / 4) * 4; z < front; z += 4) {
        add('sidewalk-tile', edge, z)
      }
      for (let z = Math.ceil(back / 8) * 8 + 4; z <= front + 4; z += 8) {
        add('street-tree', edge + direction * 4, z, direction * QUARTER_TURN)
        add('park-bench', edge + direction * 3, z + 4, -direction * QUARTER_TURN)
      }
    }
    return models
  }, [left, back, right, front, radius, road])
  const streetLamps = useMemo(() => [...blocks['street-lamp'], ...district.models['street-lamp']], [blocks, district])

  return (
    <group position-y={STREET_LEVEL}>
      <mesh position={[0, -0.07, road]} rotation-x={-QUARTER_TURN}>
        <planeGeometry args={[district.maxX - district.minX + 160, Math.max(820, front - road + 410)]} />
        <meshStandardMaterial color={dark ? '#424b48' : '#99a486'} />
      </mesh>
      <mesh
        position={[entrance.x, rise / 2, entrance.sidewalk + approach / 2]}
        rotation-x={-QUARTER_TURN - Math.atan2(rise, approach)}
      >
        <planeGeometry args={[DOOR_WIDTH, Math.hypot(approach, rise)]} />
        <meshStandardMaterial color="#c5bbae" />
      </mesh>
      <DistrictSurfaces items={avenueSurface} y={-0.033} color="#3f4247" />
      <DistrictSurfaces items={district.streets} y={-0.035} color="#3f4247" />
      <DistrictSurfaces items={district.walks} y={-0.02} color="#c1bdb3" />
      <DistrictSurfaces items={district.lawns} y={-0.026} color="#829363" />
      <DistrictSurfaces items={district.markings} y={0.004} color="#e3dfd5" />
      <DistrictSurfaces items={district.skyline} y={0} color="#ffffff" buildings />
      {Object.entries(blocks).map(([name, positions]) => <CityInstances key={name} name={name} positions={positions} />)}
      <DistrictModels district={district} fleets={fleets} lights={lights} falloff={falloff} />
      {lights > 0 && <StreetLighting positions={streetLamps} level={lights} falloff={falloff} />}
    </group>
  )
}
