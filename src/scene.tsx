import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Html, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { clone as cloneRig } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { Packet } from '../server/feed'
import type { Person } from '../server/orca'
import {
  allocate,
  labels,
  saved,
  save,
  type Selection,
  type Seats,
} from './data'

type Point = [number, number, number]
type Select = (s: Selection) => void
type Notices = Record<string, { text: string; time: number }>
type Room = {
  id: string
  name: string
  x: number
  z: number
  depth: number
  side: number
}
export function layout(snap: Packet, seats: Seats): Room[] {
  let z = 0
  const result: Room[] = []
  for (let i = 0; i < snap.projects.length; i += 2) {
    const pair = snap.projects.slice(i, i + 2)
    const depth = Math.max(
      6,
      ...pair.map(
        (p) =>
          4 +
          3.2 *
            Math.ceil(
              (Math.max(0, ...Object.values(seats[p.id] || {})) + 1) / 4,
            ),
      ),
      ...pair.map(
        (p) => 2 + snap.screens.filter((t) => t.project === p.id).length * 1.0,
      ),
    )
    pair.forEach((p, j) =>
      result.push({
        ...p,
        x: j ? 5.6 : -5.6,
        z: z + depth / 2,
        side: j ? 1 : -1,
        depth,
      }),
    )
    z += depth + 0.8
  }
  return result
}
function seatPos(r: Room, slot: number): Point {
  return [
    r.x + (slot % 2 ? 1 : -1) * 0.82,
    0,
    r.z -
      r.depth / 2 +
      2.15 +
      Math.floor(slot / 4) * 3.2 +
      (Math.floor(slot / 2) % 2 ? 1 : -1) * 1.05,
  ]
}
function Box({ at, size, color }: { at: Point; size: Point; color: string }) {
  return (
    <mesh position={at} receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} />
    </mesh>
  )
}
function Model({
  name,
  at = [0, 0, 0],
  rotation = 0,
}: {
  name: string
  at?: Point
  rotation?: number
}) {
  const { scene } = useGLTF('/kit/' + name + '.glb')
  const model = useMemo(() => scene.clone(true), [scene])
  return <primitive object={model} position={at} rotation-y={rotation} />
}
function Tag({
  at,
  children,
  small = false,
  action,
  name,
}: {
  at: Point
  children: React.ReactNode
  small?: boolean
  action?: () => void
  name?: string
}) {
  return (
    <Html
      position={at}
      center
      distanceFactor={small ? 9 : 14}
      style={{ pointerEvents: action ? 'auto' : 'none' }}
      zIndexRange={[8, 1]}
    >
      {action ? (
        <button
          className={small ? 'map-tag small' : 'map-tag'}
          aria-label={name}
          onClick={action}
        >
          {children}
        </button>
      ) : (
        <div className={small ? 'map-tag small' : 'map-tag'}>{children}</div>
      )}
    </Html>
  )
}
function Avatar({
  person,
  room,
  slot,
  select,
}: {
  person: Person
  room: Room
  slot: number
  select: Select
}) {
  const { scene } = useGLTF('/kit/seated-worker.glb')
  const model = useMemo(() => cloneRig(scene), [scene])
  const bones = useMemo(
    () =>
      Object.fromEntries(
        [
          'Hips',
          'Head',
          ...['Left', 'Right'].flatMap((s) =>
            ['Arm', 'ForeArm', 'UpLeg', 'Leg'].map((b) => s + b),
          ),
        ].map((n) => [n, model.getObjectByName(n)!]),
      ),
    [model],
  )
  const ref = useRef<THREE.Group>(null!)
  const home = seatPos(room, slot),
    face = Math.floor(slot / 2) % 2 ? Math.PI : 0
  const phase = useRef(0),
    pose = useRef(1),
    pause = useRef(2 + (slot % 3)),
    stationed = useRef(false)
  const returning = useRef(false)
  const restTime = useRef(0)
  useEffect(() => {
    if (person.state === 'idle' || person.state === 'done')
      pause.current = 2 + (slot % 3)
  }, [person.state, slot])
  const seed = person.id
    .split('')
    .reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0)
  const aisle = home[2] + (face ? 1 : -1) * 0.45
  const points: Point[] = [
    home,
    [home[0], 0, aisle],
    [room.x - room.side * 2.55, 0, aisle],
    [room.x - room.side * 2.55, 0, room.z],
    [room.side * 0.65, 0, room.z],
    [room.side * 0.65, 0, -1.8 - (seed % 4) * 0.45],
    [((seed % 7) - 3) * 0.72, 0, -2.4 - (seed % 4) * 0.55],
  ]
  useFrame((s, dt) => {
    const g = ref.current
    if (!stationed.current) {
      g.position.set(...home)
      stationed.current = true
    }
    if (person.state === 'unknown') return
    const roaming = ['done', 'idle', 'sleeping'].includes(person.state)
    const here = g.position
    let i = phase.current
    if (!roaming && !returning.current && i > 0) {
      returning.current = true
      i--
    }
    pause.current -= dt
    if (pause.current <= 0 && i === 0 && roaming && !returning.current) i = 1
    const target = points[i],
      dx = target[0] - here.x,
      dz = target[2] - here.z,
      dist = Math.hypot(dx, dz)
    const moving = dist > 0.04
    if (moving) {
      const step = Math.min(dist, Math.min(0.08, dt) * 1.35)
      here.x += (dx / dist) * step
      here.z += (dz / dist) * step
      g.rotation.y = Math.atan2(dx, dz)
    } else if (returning.current && i > 0) {
      i--
    } else if (returning.current) {
      returning.current = false
      pause.current = 5 + seed % 8
    } else if (roaming && i > 0 && i < points.length - 1) {
      i++
    } else if (roaming && i === points.length - 1) {
      restTime.current += dt
      if (restTime.current > (person.state === 'sleeping' ? 60 : 15) + seed % 16) {
        restTime.current = 0
        returning.current = true
        i--
      }
    }
    phase.current = i
    const seated = i === 0 && !moving
    if (seated) g.rotation.y = face
    pose.current = THREE.MathUtils.damp(pose.current, seated ? 1 : 0, 9, dt)
    const sit = pose.current,
      beat = s.clock.elapsedTime * 8 + (seed % 12)
    bones.Hips.position.y = 0.95 - 0.43 * sit
    for (const [side, sign] of [
      ['Left', 1],
      ['Right', -1],
    ] as const) {
      const swing = moving ? Math.sin(beat) * sign * 0.52 : 0
      bones[side + 'UpLeg'].rotation.x = -1.48 * sit + swing * (1 - sit)
      bones[side + 'Leg'].rotation.x = 1.48 * sit + Math.max(0, -swing)
      bones[side + 'Arm'].rotation.z = -sign * 1.28
      bones[side + 'Arm'].rotation.x = -0.52 * sit - swing * 0.65
      bones[side + 'ForeArm'].rotation.x = -0.72 * sit
    }
    bones.Head.rotation.y =
      Math.sin(s.clock.elapsedTime * 0.7 + (seed % 10)) * 0.09
  })
  const open = () => select({ type: 'agent', id: person.id })
  return (
    <group
      ref={ref}
      onClick={(e) => {
        e.stopPropagation()
        open()
      }}
    >
      <primitive object={model} />
      <Tag
        at={[0, 1.95, 0]}
        small
        action={open}
        name={'Abrir agente ' + person.title}
      >
        {person.provider} · {room.name}
      </Tag>
    </group>
  )
}
function RoomView({
  room: r,
  snap,
  seats,
  select,
  notices,
}: {
  room: Room
  snap: Packet
  seats: Seats
  select: Select
  notices: Notices
}) {
  const people = snap.people.filter((p) => p.project === r.id)
  const screens = snap.screens.filter(
    (t) => t.project === r.id && !people.some((p) => p.screen === t.id),
  )
  const max = Math.max(1, ...Object.values(seats[r.id] || {}))
  const active = people.filter((p) => p.state === 'working').length,
    attention = people.filter((p) => p.state === 'attention').length
  return (
    <group>
      <group
        onClick={(e) => {
          e.stopPropagation()
          select({ type: 'project', id: r.id })
        }}
      >
        <Box
          at={[r.x, -0.19, r.z]}
          size={[8.6, 0.36, r.depth]}
          color="#b9c2b0"
        />
        <Box
          at={[r.x + r.side * 4.22, 0.5, r.z]}
          size={[0.15, 1, r.depth]}
          color="#e3dfce"
        />
        <Box
          at={[r.x, 0.5, r.z - r.depth / 2]}
          size={[8.6, 1, 0.16]}
          color="#dad8c8"
        />
        <Box
          at={[r.x - r.side * 4.22, 0.32, r.z - r.depth * 0.32]}
          size={[0.14, 0.64, r.depth * 0.34]}
          color="#829b8c"
        />
        <Model
          name="planter-divider"
          at={[r.x + r.side * 2.8, 0, r.z - r.depth / 2 + 0.65]}
        />
        <Model
          name="glazed-partition-run"
          at={[r.x - r.side * 4.2, 0, r.z - r.depth * 0.31]}
          rotation={Math.PI / 2}
        />
        <Model
          name="tambour-cupboard"
          at={[r.x + r.side * 3.65, 0, r.z + r.depth / 2 - 0.9]}
          rotation={(-r.side * Math.PI) / 2}
        />
        <Model
          name="whiteboard"
          at={[r.x - r.side * 1.7, 0, r.z - r.depth / 2 + 0.12]}
        />
        <Box
          at={[r.x, -0.012, r.z - r.depth / 2 + 2.15]}
          size={[4.5, 0.04, 3.8]}
          color={r.side > 0 ? '#8caa91' : '#91a7a5'}
        />
        <Tag at={[r.x, 1.25, r.z - r.depth / 2]}>
          {r.name}{' '}
          <b>
            {active} em atividade
            {attention ? ' · ' + attention + ' aguardando' : ''}
          </b>
        </Tag>
      </group>
      {Array.from({ length: Math.ceil((max + 1) / 4) }, (_, row) =>
        [0, 1].map((col) => {
          const center = r.z - r.depth / 2 + 2.15 + row * 3.2
          return (
            <group
              key={row + '-' + col}
              onClick={(e) => {
                e.stopPropagation()
                const slots = [row * 4 + col, row * 4 + col + 2]
                const preferred = slots[Number(e.point.z > center)]
                const occupant =
                  people.find((p) => seats[r.id][p.id] === preferred) ||
                  people.find((p) => slots.includes(seats[r.id][p.id]))
                select(
                  occupant
                    ? { type: 'agent', id: occupant.id }
                    : { type: 'project', id: r.id },
                )
              }}
            >
              <Model
                name="bench-desk"
                at={[r.x + (col ? 1 : -1) * 0.82, 0, center]}
              />
            </group>
          )
        }),
      )}
      {people.map((p) => {
        const slot = seats[r.id][p.id],
          home = seatPos(r, slot),
          direction = Math.floor(slot / 2) % 2 ? -1 : 1
        const tap = () => select({ type: 'agent', id: p.id })
        const note = notices[p.id]
        return (
          <group key={p.id}>
            <group
              onClick={(e) => {
                e.stopPropagation()
                tap()
              }}
            >
              <Model
                name="monitor-arm"
                at={[home[0] + 0.38, 0, home[2] + direction * 1.05]}
                rotation={direction === 1 ? Math.PI : 0}
              />
              <Model
                name="task-chair"
                at={home}
                rotation={direction === 1 ? 0 : Math.PI}
              />
              <Model
                name="laptop"
                at={[home[0], 0.72, home[2] + direction * 0.7]}
                rotation={direction === 1 ? Math.PI : 0}
              />
              <mesh position={[home[0], 0.74, home[2] + direction * 0.65]}>
                <boxGeometry args={[1.45, 0.07, 0.68]} />
                <meshStandardMaterial
                  transparent
                  opacity={0}
                  depthWrite={false}
                />
              </mesh>
              <Tag at={[home[0], 1.25, home[2] + direction * 0.55]} small>
                {labels[p.state]}
                {note ? ' ●' : ''}
              </Tag>
              {note && Date.now() - note.time < 12000 && (
                <Tag at={[home[0], 2.5, home[2]]}>{note.text}</Tag>
              )}
            </group>
            <Avatar person={p} room={r} slot={slot} select={select} />
          </group>
        )
      })}
      {screens.map((t, i) => (
        <group
          key={t.id}
          position={[r.x + r.side * 3.1, 0, r.z - r.depth / 2 + 1 + i]}
          onClick={(e) => {
            e.stopPropagation()
            select({ type: 'screen', id: t.id })
          }}
        >
          <Box at={[0, 0.36, 0]} size={[0.95, 0.72, 0.8]} color="#807664" />
          <Model name="laptop" at={[0, 0.72, 0]} />
        </group>
      ))}
    </group>
  )
}
function Camera({
  rooms,
  selection,
  snap,
  seats,
  view,
}: {
  rooms: Room[]
  selection: Selection
  snap: Packet
  seats: Seats
  view: number
}) {
  const controls = useRef<any>(null)
  const { camera, size } = useThree()
  const initialCam = useRef(
      saved<{ eye: Point; at: Point } | null>('camera', null),
    ),
    started = useRef(false)
  const wanted = useRef<{ eye: THREE.Vector3; target: THREE.Vector3 } | null>(
    null,
  )
  const person = snap.people.find(
    (p) => selection?.type === 'agent' && p.id === selection.id,
  )
  const project =
    person?.project ||
    (selection?.type === 'screen'
      ? snap.screens.find((t) => t.id === selection.id)?.project
      : selection?.id)
  const room = rooms.find((r) => r.id === project),
    last = rooms.at(-1)
  useEffect(() => {
    if (!rooms.length) return
    if (!started.current && initialCam.current && !selection) {
      camera.position.set(...initialCam.current.eye)
      controls.current.target.set(...initialCam.current.at)
      started.current = true
      return
    }
    started.current = true
    const center = last!.z / 2
    const target = new THREE.Vector3(0, 0, center)
    let scale = Math.max(
      13,
      (center + 6) * 1.1,
      12 / Math.max(0.4, size.width / size.height),
    )
    if (room) {
      target.set(room.x, 0, room.z)
      scale = 7.2
    }
    if (room && person) {
      target.set(...seatPos(room, seats[room.id][person.id]))
      scale = 4.5
    }
    const offset = room
      ? new THREE.Vector3(scale * 0.75, scale * 1.4, scale * 1.55)
      : new THREE.Vector3(
          scale * 1.55,
          scale * 1.4,
          scale * 0.65,
        ).multiplyScalar(Math.max(0.76, 1.25 / (size.width / size.height)))
    wanted.current = { target, eye: target.clone().add(offset) }
  }, [selection?.type, selection?.id, view, last?.z, size.width, size.height])
  useFrame((_, dt) => {
    if (!wanted.current || !controls.current) return
    const { eye, target } = wanted.current,
      k = 1 - Math.exp(-dt * 7)
    camera.position.lerp(eye, k)
    controls.current.target.lerp(target, k)
    if (camera.position.distanceTo(eye) < 0.015) wanted.current = null
    controls.current.update()
  })
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      maxPolarAngle={Math.PI * 0.46}
      minDistance={3}
      maxDistance={400}
      onStart={() => {
        wanted.current = null
      }}
      onEnd={() =>
        save('camera', {
          eye: camera.position.toArray(),
          at: controls.current.target.toArray(),
        })
      }
    />
  )
}
function AnimationClock() {
  const invalidate=useThree(state=>state.invalidate)
  useEffect(()=>{
    const timer=setInterval(()=>{if(!document.hidden)invalidate()},1000/24)
    return ()=>clearInterval(timer)
  },[invalidate])
  return null
}

export function OfficeScene({
  snap,
  selection,
  select,
  notices,
  view,
}: {
  snap: Packet
  selection: Selection
  select: Select
  notices: Notices
  view: number
}) {
  const seats = useMemo(
    () => allocate(saved('seats', {}), snap.people),
    [snap.people],
  )
  useEffect(() => {
    if (snap.at) save('seats', seats)
  }, [seats, snap.at])
  const rooms = layout(snap, seats),
    end = rooms.at(-1)
  return (
    <Canvas
      camera={{ position: [16, 22, 27], fov: 40, near: 0.1, far: 600 }}
      dpr={[1, 1.5]}
      frameloop="demand"
      gl={{ antialias: true }}
    >
      <AnimationClock/>
      <color attach="background" args={['#dce1d9']} />
      <hemisphereLight intensity={1.7} args={['#fffbee', '#a6b5a2']} />
      <directionalLight position={[8, 18, 6]} intensity={1.8} />
      <gridHelper args={[220, 110, '#b7c3b7', '#cbd3c8']} position-y={-0.45} />
      <Suspense fallback={null}>
        <Box
          at={[0, -0.2, (end?.z || 5) / 2]}
          size={[2.6, 0.32, (end?.z || 5) + 9]}
          color="#ded4b9"
        />
        <Box at={[0, -0.15, -3]} size={[10, 0.28, 6]} color="#c9bca6" />
        <Model name="breakout-sofa" at={[-2, 0, -4.7]} />
        <Model name="tea-point-counter" at={[2, 0, -4.8]} />
        <Model name="coffee-machine" at={[2, 0.91, -4.8]} />
        <Tag at={[-1, 1.35, -5]}>Café</Tag>
        {rooms.map((r) => (
          <RoomView
            key={r.id}
            room={r}
            snap={snap}
            seats={seats}
            select={select}
            notices={notices}
          />
        ))}
      </Suspense>
      <Camera
        rooms={rooms}
        selection={selection}
        snap={snap}
        seats={seats}
        view={view}
      />
    </Canvas>
  )
}
