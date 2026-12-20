import { createContext, Suspense, use, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, events as pointerEvents, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { OrbitControls, Html, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { clone as cloneRig } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { Packet } from '../server/feed'
import type { Person } from '../server/orca'
import type { Look } from './theme'
import { saved, save, type Selection, type Seats } from './data'
import { aim, lock, pointerNdc, seated, TAP_TURN, turnedBy, type Aim } from './aim'
import { CAT_ACTS, CAT_SPECS, catRig, playCatAct, type CatAct } from './cat-acts'
import { LangProvider, stateLabel, useT, type Lang } from './i18n'
import {
  buildWorld,
  deskRow,
  hash,
  POD,
  TALL,
  roomTagMetrics,
  seatFace,
  seatPos,
  seatToward,
  type Cat,
  type Island,
  type Item,
  type Point,
  type Room,
  type Spot,
  type World,
} from './world'
import { giveWay, Life, newWay, routeTo, seen, stepPerson, vantage, WAY, type Desk, type Goal, type Member } from './life'
import { build, disposePerson, firstName, loadPeople, persona } from './characters'
import { useAvatar } from './self'
import { angleDamp, animate, BONES, gaze, pulse, type Bones, type Body } from './motion'
import { aimNear, facePoint, FOLLOW, followCamera, followDistance, tilt } from './follow-camera'
import { drive, type View } from './drive'
import { ProviderLogo, modelOf, providerKey } from './provider'
import { City } from './city'
import { cityEntrance, DOOR_HEIGHT, DOOR_WIDTH } from './city-layout'
import { CitySky, HorizonClouds } from './city-sky'
import type { CityTimeMode } from './sky-time'
import { OcclusionProvider, useOccluder, useOcclusion } from './occlusion.tsx'

type Select = (s: Selection) => void
type Notices = Record<string, { text: string; time: number }>
const ATTENTION = '#ff8a1c'
const READY = '#4cb782'
const now = () => performance.now() / 1000
// Every avatar's body (position and facing), so the camera can find people who roam.
const where = new Map<string, THREE.Object3D>()
// Things the crosshair can name: groups whose descendants carry `userData.aim`.
const aimables = new Set<THREE.Object3D>()
function useAimable(ref: { current: THREE.Object3D | null }) {
  useEffect(() => {
    const o = ref.current
    if (!o) return
    aimables.add(o)
    return () => void aimables.delete(o)
  }, [ref])
}
// The user: in third person, their eye and the agent that should look at it;
// always, where their body stands (`at`, also in the orbit view), its facing and
// whether it is seated, so agents walk around it and SelfBody draws it.
const me = {
  on: false,
  eye: new THREE.Vector3(),
  target: null as string | null,
  at: null as [number, number] | null,
  yaw: 0,
  walk: 0,
  seat: null as null | 'sit' | 'low',
  // how far the third-person camera trails the character right now (eased towards the chosen distance)
  zoom: FOLLOW.initial,
}
const EYE = 1.6
// True in third person: labels keep a constant size instead of growing as you walk up to them.
const InPerson = createContext(false)
// Only a real click selects: a drag that starts on an object turns the view.
// With the mouse captured the pointer never moves, so the view's turn decides.
function tapped(e: ThreeEvent<MouseEvent>) {
  if (typeof document !== 'undefined' && document.pointerLockElement) return turnedBy(lock.down, lock.now) < TAP_TURN
  e.stopPropagation()
  return e.delta <= 4
}

function Box({
  at,
  size,
  color,
  opacity,
}: {
  at: Point
  size: Point
  color: string
  opacity?: number
}) {
  return (
    <mesh position={at} receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        transparent={opacity !== undefined}
        opacity={opacity ?? 1}
      />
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
  // SkeletonUtils keeps skinned parts (e.g. a parasol valance) bound to their own copy
  const model = useMemo(() => cloneRig(scene), [scene])
  const walking = useContext(InPerson)
  const occlusion = useOcclusion()
  useEffect(() => {
    if (walking && (TALL.has(name) || name === 'breakout-sofa' || name === 'floor-houseplant'))
      return occlusion?.register(model)
  }, [walking, occlusion, model, name])
  return <primitive object={model} position={at} rotation-y={rotation} />
}
// Pulsing floor highlight under a station whose session waits for the user.
// Pulsing floor glow at the desk: orange when the agent needs the user, green for an unread finished turn.
function AttentionPad({ at, color = ATTENTION }: { at: Point; color?: string }) {
  const material = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(({ clock }) => {
    if (material.current)
      material.current.opacity =
        0.45 + ((Math.sin(clock.elapsedTime * 3) + 1) / 2) * 0.45
  })
  return (
    <mesh position={at} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[1.6, 2.6]} />
      <meshBasicMaterial
        ref={material}
        color={color}
        toneMapped={false}
        transparent
        depthWrite={false}
      />
    </mesh>
  )
}
function Tag({
  at,
  children,
  small = false,
  action,
  name,
  tone,
  title,
  fixed = false,
}: {
  at: Point
  children: React.ReactNode
  small?: boolean
  /** Constant pixel size: room signs must not grow over the desks in close-ups. */
  fixed?: boolean
  action?: () => void
  name?: string
  tone?: 'attention' | 'ready' | 'done'
  title?: string
}) {
  const className = ['map-tag', small && 'small', tone].filter(Boolean).join(' ')
  const constant = useContext(InPerson) || fixed
  return (
    <Html
      position={at}
      center
      distanceFactor={constant ? undefined : small ? 9 : 14}
      style={{ pointerEvents: action ? 'auto' : 'none' }}
      zIndexRange={[8, 1]}
    >
      {action ? (
        <button className={className} aria-label={name} title={title} onClick={action}>
          {children}
        </button>
      ) : (
        <div className={className} title={title}>
          {children}
        </div>
      )}
    </Html>
  )
}

function RoomTag({
  at,
  width,
  title,
  children,
}: {
  at: Point
  width: number
  title: string
  children: React.ReactNode
}) {
  const inPerson = useContext(InPerson)
  const el = useRef<HTMLDivElement>(null)
  const last = useRef({ scale: -1, opacity: -1 })
  const pts = useMemo(
    () => ({
      left: new THREE.Vector3(),
      right: new THREE.Vector3(),
      forward: new THREE.Vector3(),
      delta: new THREE.Vector3(),
    }),
    [],
  )
  useFrame(({ camera, size }) => {
    const node = el.current
    if (!node) return
    let scale = 1
    let opacity = 1
    if (!inPerson) {
      pts.left.set(at[0] - width / 2, at[1], at[2])
      pts.right.set(at[0] + width / 2, at[1], at[2])
      camera.getWorldDirection(pts.forward)
      const leftInFront = pts.delta.subVectors(pts.left, camera.position).dot(pts.forward) > 0.1
      const rightInFront = pts.delta.subVectors(pts.right, camera.position).dot(pts.forward) > 0.1
      if (leftInFront && rightInFront) {
        pts.left.project(camera)
        pts.right.project(camera)
        const dx = ((pts.right.x - pts.left.x) * size.width) / 2
        const dy = ((pts.right.y - pts.left.y) * size.height) / 2
        ;({ scale, opacity } = roomTagMetrics(dx, dy))
      }
    }
    if (Math.abs(scale - last.current.scale) > 0.005) {
      last.current.scale = scale
      node.style.transform = `scale(${scale.toFixed(3)})`
    }
    if (Math.abs(opacity - last.current.opacity) > 0.01) {
      last.current.opacity = opacity
      node.style.opacity = opacity.toFixed(3)
      node.style.visibility = opacity < 0.02 ? 'hidden' : ''
    }
  })
  return (
    <Html position={at} center style={{ pointerEvents: 'none' }} zIndexRange={[8, 1]}>
      <div ref={el} className="map-tag room" title={title}>
        {children}
      </div>
    </Html>
  )
}

// ---------- people ----------

function useBones(model: THREE.Group) {
  useEffect(() => () => disposePerson(model), [model])
  return useMemo(
    () => Object.fromEntries(BONES.map((n) => [n, model.getObjectByName(n)!])),
    [model],
  ) as Bones
}
// Small things people hold: a cup, a game controller, a paddle.
function useProps(model: THREE.Object3D) {
  const { scene: cupScene } = useGLTF('/kit/takeaway-cup.glb')
  return useMemo(() => {
    const hand = new THREE.Group()
    hand.position.fromArray(model.userData.grip?.right.offset ?? [-0.067, 0, -0.024])
    model.getObjectByName('RightHand')!.add(hand)
    const cup = cupScene.clone(true)
    cup.rotation.x = Math.PI / 2
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.03, 0.08),
      new THREE.MeshStandardMaterial({ color: '#202024' }),
    )
    const paddle = new THREE.Group()
    const blade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.015, 18),
      new THREE.MeshStandardMaterial({ color: '#c0262d' }),
    )
    blade.rotation.z = Math.PI / 2
    blade.position.y = -0.1
    paddle.add(blade)
    const cue = new THREE.Group()
    const butt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.018, 0.46, 10),
      new THREE.MeshStandardMaterial({ color: '#3b2416' }),
    )
    butt.position.y = 0.15
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.014, 0.72, 10),
      new THREE.MeshStandardMaterial({ color: '#dfb882' }),
    )
    shaft.position.y = -0.44
    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0085, 0.009, 0.025, 10),
      new THREE.MeshStandardMaterial({ color: '#3b82f6' }),
    )
    tip.position.y = -0.81
    cue.add(butt, shaft, tip)
    const props = { cup, pad, paddle, cue }
    for (const p of Object.values(props)) {
      p.visible = false
      p.traverse(o => { o.userData.officeProp = true })
      hand.add(p)
    }
    return props
  }, [model, cupScene])
}

// ---------- code rising from the laptop while an agent works ----------

const SNIPPETS = [
  'const ok = await run()',
  'if (err) return',
  'git commit -m "fix"',
  'npm test',
  '</div>',
  'import { x } from "y"',
  'fn main() {}',
  '() => { ... }',
  'return result;',
  'SELECT * FROM t',
  'for (const x of xs)',
  'pnpm build',
]
let snippetTextures: THREE.CanvasTexture[] | null = null
// Drawn once and shared by every desk (browsers cap WebGL resources, so no per-agent canvases).
function codeTextures() {
  return (snippetTextures ??= SNIPPETS.map((text) => {
    const c = document.createElement('canvas')
    c.width = 640
    c.height = 96
    const g = c.getContext('2d')!
    g.font = '700 44px Consolas, "Courier New", monospace'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineJoin = 'round'
    g.lineWidth = 6
    g.strokeStyle = 'rgba(6, 36, 20, 0.85)'
    g.shadowColor = '#22f08a'
    g.shadowBlur = 14
    g.strokeText(text, 320, 49)
    g.shadowColor = '#34f59a'
    g.shadowBlur = 12
    g.fillStyle = '#d4ffe8'
    g.fillText(text, 320, 49)
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }))
}
const FLOW = { count: 5, period: 3.5, rise: 1.35, from: 0.98, ahead: 0.66 }
// Lines of code float up from the laptop and fade out, only while `on.current` is true.
function CodeFlow({ on, seed }: { on: { current: boolean }; seed: number }) {
  const group = useRef<THREE.Group>(null!)
  const level = useRef(0)
  const sprites = useMemo(
    () =>
      Array.from({ length: FLOW.count }, () => {
        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false, opacity: 0 }),
        )
        sprite.scale.set(1.333, 0.2, 1)
        return sprite
      }),
    [],
  )
  useEffect(() => () => sprites.forEach((s) => s.material.dispose()), [sprites])
  useFrame((_, delta) => {
    level.current = THREE.MathUtils.damp(level.current, on.current ? 1 : 0, 4, Math.min(delta, 0.1))
    const g = group.current
    g.visible = level.current > 0.01
    if (!g.visible) return
    const t = now(),
      textures = codeTextures()
    sprites.forEach((sprite, i) => {
      const phase = t / FLOW.period + i / FLOW.count,
        u = phase % 1
      sprite.material.map = textures[(seed + i * 5 + Math.floor(phase)) % textures.length]
      sprite.position.set(
        Math.sin(i * 2.4 + seed) * 0.26 + Math.sin(t * 0.9 + i) * 0.04,
        FLOW.from + u * FLOW.rise,
        FLOW.ahead + ((i % 3) - 1) * 0.08,
      )
      sprite.material.opacity = Math.pow(Math.sin(Math.PI * u), 0.6) * 0.98 * level.current
    })
  })
  return (
    <group ref={group} visible={false}>
      {sprites.map((s, i) => (
        <primitive key={i} object={s} />
      ))}
    </group>
  )
}

// Beyond FAR_IN metres an unread reply shrinks to a glowing dot; it grows back under FAR_OUT.
const FAR_IN = 16,
  FAR_OUT = 13
const clip = (text: string, max = 90) =>
  text.length > max ? text.slice(0, max).trimEnd() + '…' : text
function Avatar({
  person,
  room,
  desk,
  life,
  select,
  note,
}: {
  person: Person
  room: Room
  desk: Desk
  life: Life
  select: Select
  note?: { text: string; time: number }
}) {
  const look = useMemo(() => persona(person.id), [person.id])
  const makers = use(loadPeople([look.model]))
  const { t: tr } = useT()
  const seed = hash(person.id)
  const model = useMemo(() => build(makers, look, { unarmed: true }), [makers, look])
  const bones = useBones(model)
  const props = useProps(model)
  const ref = useRef<THREE.Group>(null!)
  const typing = useRef(false)
  const [far, setFar] = useState(false)
  const nav = useRef({
    key: '',
    path: [] as [number, number][],
    body: { sit: 1, low: 0, walk: 0 },
    life: null as Life | null,
    arrivedAt: 0,
    way: newWay(),
  })
  useEffect(() => () => void where.delete(person.id), [person.id])
  useFrame((s, delta) => {
    const g = ref.current,
      st = nav.current,
      dt = Math.min(delta, 0.1),
      t = now()
    if (st.life !== life) {
      st.life = life
      st.key = ''
      st.path = []
      st.body = { sit: 1, low: 0, walk: 0 }
      st.arrivedAt = 0
      g.position.set(desk.x, 0, desk.z)
      g.rotation.y = desk.face
    }
    where.set(person.id, g)
    const distance = s.camera.position.distanceTo(g.position)
    if (far ? distance < FAR_OUT : distance > FAR_IN) setFar(!far)
    const goal = life.goal(person.id)
    if (!goal) return
    if (goal.key !== st.key) {
      st.key = goal.key
      st.path = routeTo(life.nav, [g.position.x, g.position.z], goal)
      st.arrivedAt = st.path.length ? 0 : t
    }
    const pos = g.position
    let moving = false
    if (st.path.length) {
      const here: [number, number] = [pos.x, pos.z]
      // the user's body: go round it, or wait nearby until it moves
      let way = giveWay(here, st.path, me.at, t, st.way)
      if (way === 'replan' && me.at) {
        const round = routeTo(life.nav, here, goal, { at: me.at, radius: WAY.clear })
        if (round?.length) {
          st.path = round
          st.way = newWay()
          way = 'go'
        } else way = giveWay(here, st.path, me.at, t, st.way)
      }
      const [tx, tz] = st.path[0]
      const dx = tx - pos.x,
        dz = tz - pos.z,
        dist = Math.hypot(dx, dz)
      // stand up before walking off
      if (st.body.sit > 0.15 || st.body.low > 0.15) {
        moving = false
      } else if (dist < 0.05) {
        st.path.shift()
      } else if (way === 'wait') {
        moving = false
      } else {
        moving = true
        const step = Math.min(dist, dt * 1.25)
        pos.x += (dx / dist) * step
        pos.z += (dz / dist) * step
        const heading = Math.atan2(dx, dz)
        g.rotation.y = angleDamp(g.rotation.y, heading, 12, dt)
      }
      if (!st.path.length) st.arrivedAt = t
    } else {
      g.rotation.y = angleDamp(g.rotation.y, goal.face, 8, dt)
    }
    const arrived = !st.path.length
    const b = st.body
    b.walk = THREE.MathUtils.damp(b.walk, moving ? 1 : 0, 10, dt)
    b.sit = THREE.MathUtils.damp(b.sit, arrived && goal.pose !== 'stand' ? 1 : 0, 6, dt)
    b.low = THREE.MathUtils.damp(b.low, arrived && goal.pose === 'low' ? 1 : 0, 6, dt)
    let social = null
    if (arrived) {
      const mates = goal.spot ? life.mates(goal.spot, person.id) : []
      const partner = goal.partner ? life.goal(goal.partner) : undefined
      const together = (partner?.partner === person.id && partner.key === goal.key) || mates.length > 0
      if (together) {
        const pairSeed = goal.partner ? hash(goal.key) : hash(goal.spot?.group || '')
        const turnLen = 3 + (pairSeed % 3)
        const lead = goal.lead ?? (hash(person.id) % 2 === 0)
        const talking = Math.floor((t + (pairSeed % 7)) / turnLen) % 2 === (lead ? 0 : 1)
        social = {
          talking,
          laughing: pulse(t, 15 + (pairSeed % 6), 1.8, pairSeed % 11),
          waving: goal.act === 'chat' && t - st.arrivedAt < 2.2,
        }
      }
    }
    typing.current = arrived && goal.act === 'type'
    // third person: the selected agent turns its head (and chest) to the user
    const look =
      me.on && me.target === person.id
        ? gaze(
            { x: pos.x, z: pos.z, face: g.rotation.y, head: 1.6 - 0.45 * b.sit - 0.2 * b.low },
            [me.eye.x, me.eye.y, me.eye.z],
          )
        : null
    animate(bones, b, moving ? 'walk' : arrived ? goal.act : 'watch', t, dt, seed, social, look)
    props.cup.visible = arrived && (goal.act === 'coffee' || goal.act === 'order')
    props.pad.visible = arrived && goal.act === 'game'
    props.paddle.visible = arrived && goal.act === 'pingpong'
    props.cue.visible = arrived && goal.act === 'pool'
  })
  const open = () => select({ type: 'agent', id: person.id })
  return (
    <group
      ref={ref}
      userData={{ aim: { kind: 'agent', label: firstName(person.id) } }}
      onClick={(e) => {
        if (tapped(e)) open()
      }}
    >
      <primitive object={model} />
      <CodeFlow on={typing} seed={seed} />
      <Tag
        at={[0, 1.95, 0]}
        small
        action={open}
        name={tr('scene.openAgent', { title: person.title })}
        title={firstName(person.id) + ' · ' + person.provider + (modelOf(person) ? ' · ' + modelOf(person) : '')}
      >
        {providerKey(person.provider) ? (
          <span className="agent-tag">
            <ProviderLogo provider={person.provider} size={13} />
            <span>{firstName(person.id)}</span>
          </span>
        ) : (
          firstName(person.id) + ' · ' + person.provider
        )}
      </Tag>
      {note && (
        <Tag
          at={[0, 2.45, 0]}
          tone="done"
          small={far}
          fixed={far}
          action={open}
          name={tr('scene.replyFrom', { name: firstName(person.id), text: clip(note.text) })}
          title={note.text}
        >
          {far ? '●' : clip(note.text)}
        </Tag>
      )}
    </group>
  )
}
// Café staff: not an agent, just lives behind the counter.
function Npc({ item }: { item: Extract<Item, { kind: 'npc' }> }) {
  const look = useMemo(() => persona(item.seed, item.look), [item.seed, item.look])
  const makers = use(loadPeople([look.model]))
  const model = useMemo(() => build(makers, look), [makers, look])
  const bones = useBones(model)
  const body = useRef<Body>({ sit: 0, low: 0, walk: 0 })
  useFrame((_, dt) => {
    const t = now()
    animate(bones, body.current, pulse(t, 8, 3) ? 'order' : 'watch', t, Math.min(dt, 0.1), 7, null)
  })
  return <primitive object={model} position={[item.x, 0, item.z]} rotation-y={item.rot} />
}

// ---------- places ----------

function Bean({ x, z, color }: { x: number; z: number; color: string }) {
  return (
    <mesh position={[x, 0.24, z]} scale={[1, 0.6, 1]} castShadow receiveShadow>
      <sphereGeometry args={[0.42, 24, 16]} />
      <meshStandardMaterial color={color} roughness={0.95} />
    </mesh>
  )
}
function PingPong({ x, z, group, life }: { x: number; z: number; group: string; life: Life }) {
  const ball = useRef<THREE.Mesh>(null!)
  useFrame(() => {
    const playing = life.occupied(group) >= 2
    ball.current.visible = playing
    if (!playing) return
    const p = (now() * 0.54) % 1,
      dirn = Math.floor(now() * 0.54) % 2 ? -1 : 1
    const u = dirn > 0 ? p : 1 - p
    ball.current.position.set(-1.15 + u * 2.3, 0.82 + Math.abs(Math.sin(p * Math.PI * 2)) * 0.28, Math.sin(now() * 1.3) * 0.25)
  })
  return (
    <group position={[x, 0, z]}>
      <Box at={[0, 0.74, 0]} size={[2.2, 0.05, 1.2]} color="#1f5fa8" />
      <Box at={[0, 0.767, 0]} size={[2.2, 0.004, 0.025]} color="#f5f5f5" />
      <Box at={[0, 0.84, 0]} size={[0.02, 0.15, 1.3]} color="#e9e9e9" opacity={0.85} />
      {[
        [-0.95, -0.5],
        [0.95, -0.5],
        [-0.95, 0.5],
        [0.95, 0.5],
      ].map(([lx, lz]) => (
        <Box key={lx + ':' + lz} at={[lx, 0.36, lz]} size={[0.06, 0.72, 0.06]} color="#2b2b2b" />
      ))}
      <mesh ref={ball}>
        <sphereGeometry args={[0.035, 12, 8]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
    </group>
  )
}
const POOL_BALLS = ['#f7f7f5', '#e63946', '#f4c430', '#1d1e24'] as const
function PoolTable({ x, z, group, life }: { x: number; z: number; group: string; life: Life }) {
  const { scene } = useGLTF('/kit/pool-table.glb')
  const model = useMemo(() => scene.clone(true), [scene])
  const cues = useMemo(() => model.getObjectByName('cues'), [model])
  const rack = useMemo(() => model.getObjectByName('balls'), [model])
  const balls = useRef<THREE.Group>(null!)
  const bounce = (v: number, limit: number) => {
    const span = limit * 2
    const m = (((v + limit) % (span * 2)) + span * 2) % (span * 2)
    return (m <= span ? m : span * 2 - m) - limit
  }
  useFrame(() => {
    const playing = life.occupied(group) >= 1
    if (cues) cues.visible = !playing
    if (rack) rack.visible = !playing
    balls.current.visible = playing
    if (!playing) return
    const t = now()
    // Four balls gently rolling and rebounding off the rails while players take turns.
    const tracks: [number, number, number, number][] = [
      [t * 0.58, t * 0.24, 0.9, 0.42],
      [0.42 + t * 0.34, -0.18 + t * 0.41, 0.9, 0.42],
      [-0.35 - t * 0.27, 0.22 + t * 0.31, 0.9, 0.42],
      [0.15 + t * 0.22, -0.3 - t * 0.29, 0.9, 0.42],
    ]
    tracks.forEach(([vx, vz, lx, lz], i) => {
      balls.current.children[i]?.position.set(bounce(vx, lx), 0.818, bounce(vz, lz))
    })
  })
  return (
    <group position={[x, 0, z]}>
      <primitive object={model} />
      <group ref={balls} visible={false}>
        {POOL_BALLS.map((color) => (
          <mesh key={color} position={[0, 0.818, 0]}>
            <sphereGeometry args={[0.033, 12, 8]} />
            <meshStandardMaterial color={color} />
          </mesh>
        ))}
      </group>
    </group>
  )
}
// rolling over turns the cat about its middle, not its feet
const CAT_PIVOT = 0.12
function OfficeCat({
  cat,
  spots,
  life,
}: {
  cat: Cat
  spots: [number, number][]
  life: Life
}) {
  const { scene, animations } = useGLTF('/kit/' + cat.model + '.glb')
  const model = useMemo(() => cloneRig(scene), [scene])
  const group = useRef<THREE.Group>(null)
  // a click plays the cat's next action (see cat-acts.ts) with a speech bubble
  const { t: tr } = useT()
  const rig = useMemo(() => catRig(model), [model])
  const inner = useRef<THREE.Group>(null) // spinning after the tail
  const pivot = useRef<THREE.Group>(null) // rolling over
  const [saying, setSaying] = useState<CatAct | null>(null)
  useAimable(group)
  const reducedMotion = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)'), [])
  const mixer = useMemo(() => new THREE.AnimationMixer(model), [model])
  const actions = useMemo(() => {
    const map: Record<string, THREE.AnimationAction> = {}
    for (const clip of animations) {
      map[clip.name.toLowerCase()] = mixer.clipAction(clip)
    }
    return map
  }, [animations, mixer])
  const seed = useMemo(() => hash(cat.id), [cat.id])
  const state = useRef({
    x: cat.home[0],
    z: cat.home[1],
    yaw: cat.face,
    path: [] as [number, number][],
    running: false,
    wait: 1.5 + (seed % 5) * 0.9,
    step: seed || 1,
    clip: '',
    act: null as CatAct | null,
    actAt: 0,
    turns: seed % 2,
    toward: 0,
  })
  const play = (from: THREE.Vector3) => {
    const s = state.current
    const act = CAT_ACTS[cat.model][s.turns++ % 2]
    s.act = act
    s.actAt = now()
    s.path = []
    s.running = false
    s.toward = Math.atan2(from.x - s.x, from.z - s.z)
    switchClip(CAT_SPECS[act].clip)
    setSaying(act)
  }
  const switchClip = (name: string) => {
    const chosen = actions[name] ? name : actions.idle ? 'idle' : Object.keys(actions)[0]
    if (!chosen || state.current.clip === chosen) return
    const prev = actions[state.current.clip]
    const next = actions[chosen]
    next.reset().fadeIn(0.25).play()
    if (prev) prev.fadeOut(0.25)
    state.current.clip = chosen
  }
  useEffect(() => {
    switchClip('idle')
    return () => {
      mixer.stopAllAction()
    }
  }, [mixer, actions])
  useEffect(() => {
    const s = state.current
    const [sx, sz] = life.nav.snap([s.x, s.z])
    s.x = sx
    s.z = sz
    s.path = []
  }, [life])
  const rand = () => {
    let t = (state.current.step = (state.current.step + 0x6d2b79f5) | 0)
    t = Math.imul(t ^ (t >>> 15), 1 | t)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    rig.reset()
    mixer.update(dt)
    const g = group.current
    if (!g) return
    const s = state.current
    if (s.act) {
      const spec = CAT_SPECS[s.act],
        t = now() - s.actAt
      let move: ReturnType<typeof playCatAct> = {}
      if (t >= spec.duration) {
        s.act = null
        s.wait = 2 + rand() * 3
        switchClip('idle')
        setSaying(null)
      } else {
        if (spec.face && t < 0.8) s.yaw = angleDamp(s.yaw, s.toward, 8, dt)
        if (!reducedMotion.matches) move = playCatAct(rig, s.act, t)
      }
      if (pivot.current) pivot.current.rotation.z = move.roll ?? 0
      if (inner.current) {
        inner.current.rotation.y = move.spin ?? 0
        inner.current.position.set(move.around?.[0] ?? 0, 0, move.around?.[1] ?? 0)
      }
      g.position.set(s.x, 0, s.z)
      g.rotation.y = s.yaw
      return
    }
    if (reducedMotion.matches) {
      switchClip('idle')
      g.position.set(s.x, 0, s.z)
      g.rotation.y = s.yaw
      return
    }
    if (s.path.length > 0) {
      const [tx, tz] = s.path[0]
      const dx = tx - s.x
      const dz = tz - s.z
      const dist = Math.hypot(dx, dz)
      const speed = s.running ? 1.65 : 0.85
      if (dist <= speed * dt + 0.04) {
        s.x = tx
        s.z = tz
        s.path.shift()
        if (s.path.length === 0) {
          s.running = false
          s.wait = 4 + rand() * 5.5
          switchClip(actions.arch && rand() < 0.25 ? 'arch' : 'idle')
        }
      } else {
        s.x += (dx / dist) * speed * dt
        s.z += (dz / dist) * speed * dt
        s.yaw = angleDamp(s.yaw, Math.atan2(dx, dz), 9, dt)
        switchClip(s.running ? 'run' : 'walk')
      }
    } else {
      s.wait -= dt
      if (s.wait <= 0 && spots.length > 1) {
        // Favor the cat corner ~35% of the time, otherwise roam the whole office.
        const cornerCount = Math.min(5, spots.length)
        const pool = rand() < 0.35 ? spots.slice(0, cornerCount) : spots
        const pick = pool[Math.floor(rand() * pool.length)]
        const goal = life.nav.snap(pick)
        if (Math.hypot(goal[0] - s.x, goal[1] - s.z) > 0.6) {
          const route = life.nav.path([s.x, s.z], goal)
          if (route.length > 0) {
            const total = Math.hypot(goal[0] - s.x, goal[1] - s.z)
            s.path = route
            s.running = total > 4.5 && rand() < 0.22
            switchClip(s.running ? 'run' : 'walk')
          } else {
            s.wait = 2
          }
        } else {
          s.wait = 2.5
        }
      }
    }
    g.position.set(s.x, 0, s.z)
    g.rotation.y = s.yaw
  })
  return (
    <group
      ref={group}
      position={[cat.home[0], 0, cat.home[1]]}
      rotation-y={cat.face}
      userData={{ aim: { kind: 'cat', label: tr('cat.aim', { name: tr(`cat.name.${cat.model}`) }) } }}
      onClick={(e) => {
        if (!tapped(e)) return
        e.stopPropagation()
        play(e.camera.position)
      }}
    >
      <group ref={inner}>
        <group ref={pivot} position-y={CAT_PIVOT}>
          <primitive object={model} position-y={-CAT_PIVOT} />
        </group>
      </group>
      {/* easier to click (and to aim at) than the thin legs and tail */}
      <mesh position={[0, 0.17, 0]}>
        <boxGeometry args={[0.24, 0.34, 0.55]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {saying && (
        <Tag at={[0, 0.6, 0]} small tone="done">
          {tr(`cat.say.${saying}`)}
        </Tag>
      )}
    </group>
  )
}

function ItemView({ item, life }: { item: Item; life: Life }) {
  switch (item.kind) {
    case 'model':
      return <Model name={item.name} at={[item.x, item.y ?? 0, item.z]} rotation={item.rot} />
    case 'box':
      return (
        <Box
          at={[item.x, item.y, item.z]}
          size={item.size}
          color={item.color}
          opacity={item.opacity}
        />
      )
    case 'bean':
      return <Bean x={item.x} z={item.z} color={item.color} />
    case 'pingpong':
      return <PingPong x={item.x} z={item.z} group={item.group} life={life} />
    case 'pool':
      return <PoolTable x={item.x} z={item.z} group={item.group} life={life} />
    case 'npc':
      return (
        <Suspense fallback={null}>
          <Npc item={item} />
        </Suspense>
      )
  }
}
function IslandView({ island, life, select }: { island: Island; life: Life; select: Select }) {
  const icon = { lounge: '🛋️', games: '🎮', cafe: '☕', garden: '🌿' }[island.kind]
  const { t: tr } = useT()
  const label = tr(`island.${island.kind}`)
  return (
    <group>
      {island.items.map((it, i) => (
        <ItemView key={i} item={it} life={life} />
      ))}
      <Tag
        at={[island.x, 2.9, -2.6]}
        action={() => select({ type: 'island', id: String(island.index) })}
        name={tr('scene.seeIsland', { name: label })}
      >
        {icon} {label}
      </Tag>
    </group>
  )
}

function EntranceDoor({ x, z }: { x: number; z: number }) {
  const { scene } = useGLTF('/kit/arched-entry-door.glb')
  const model = useMemo(() => scene.clone(), [scene])
  const left = model.getObjectByName('door-leaf')
  // The export names the first hinge. Its mirrored sibling is at positive X.
  const right = left?.parent?.children.find((leaf) => leaf.position.x > 0)
  useFrame((_, dt) => {
    if (!left || !right) return
    const near = me.on && Math.abs(me.eye.x - x) < 1.35 && Math.abs(me.eye.z - z) < 1.9
    left.rotation.y = THREE.MathUtils.damp(left.rotation.y, near ? -Math.PI / 2 : 0, 12, dt)
    right.rotation.y = -left.rotation.y
  })
  return <primitive object={model} position={[x, 0, z]} rotation-y={Math.PI} />
}

function Building({ world, city }: { world: World; city: boolean }) {
  const [x0, z0, x1, z1] = world.bounds
  const w = x1 - x0,
    d = z1 - z0,
    cx = (x0 + x1) / 2,
    cz = (z0 + z1) / 2
  const wall = '#eeebe4'
  const entrance = cityEntrance(world.bounds)
  const windows: number[] = []
  const windowHalf = 1.1
  for (let x = x0 + 3; x < x1 - 2; x += 3.2) {
    if (!city || Math.abs(x - entrance.x) > windowHalf + DOOR_WIDTH / 2 + 0.15) windows.push(x)
  }
  const openings = [
    { x: entrance.x, width: DOOR_WIDTH, bottom: 0, top: DOOR_HEIGHT },
    ...windows.map((x) => ({ x, width: windowHalf * 2, bottom: 0.95, top: 2.15 })),
  ]
  const wallStarts = [x0 - 0.3, ...openings.map(({ x, width }) => x + width / 2)]
  const wallEnds = [...openings.map(({ x, width }) => x - width / 2), x1 + 0.3]
  const backWall = useRef<THREE.Group>(null)
  const leftWall = useRef<THREE.Group>(null)
  const rightWall = useRef<THREE.Group>(null)
  const frontWall = useRef<THREE.Group>(null)
  const boundsKey = world.bounds.join(',')
  useOccluder(backWall, [city, boundsKey])
  useOccluder(leftWall, [boundsKey])
  useOccluder(rightWall, [boundsKey])
  useOccluder(frontWall, [boundsKey])
  return (
    <group>
      <Box at={[cx, -0.1, cz]} size={[w + 0.6, 0.2, d + 0.6]} color="#c99d6e" />
      {Array.from({ length: Math.floor(d / 0.9) }, (_, i) => (
        <Box
          key={i}
          at={[cx, 0.001, z0 + 0.45 + i * 0.9]}
          size={[w, 0.001, 0.02]}
          color="#b8885b"
        />
      ))}
      <group ref={backWall}>
        {city ? (
          <>
            {wallStarts.map((start, i) => (
              <Box
                key={start}
                at={[(start + wallEnds[i]) / 2, 1.3, entrance.z]}
                size={[wallEnds[i] - start, 2.6, 0.3]}
                color={wall}
              />
            ))}
            {openings.map(({ x, width, bottom, top }) => (
              <group key={x}>
                {bottom > 0 && <Box at={[x, bottom / 2, entrance.z]} size={[width, bottom, 0.3]} color={wall} />}
                <Box at={[x, (2.6 + top) / 2, entrance.z]} size={[width, 2.6 - top, 0.3]} color={wall} />
              </group>
            ))}
            <EntranceDoor x={entrance.x} z={entrance.z} />
          </>
        ) : (
          <Box at={[cx, 1.3, z0 - 0.15]} size={[w + 0.6, 2.6, 0.3]} color={wall} />
        )}
        {windows.map((x) => (
          <Box
            key={x}
            at={[x, 1.55, z0 + 0.005]}
            size={[windowHalf * 2, 1.2, 0.02]}
            color="#a9cde0"
            opacity={city ? 0.14 : 0.85}
          />
        ))}
        {windows.slice(1).map((x, i) => {
          const gap = (windows[i] + x) / 2
          return i % 2 === 0 && Math.abs(gap - cx) > 0.65 ? (
            <Model key={x} name="framed-wall-art" at={[gap, 0, z0 + 0.031]} />
          ) : null
        })}
        <Model name="wall-clock" at={[cx, 0, z0 + 0.05]} />
      </group>
      <group ref={leftWall}>
        <Box at={[x0 - 0.15, 1.3, cz]} size={[0.3, 2.6, d + 0.6]} color={wall} />
      </group>
      <group ref={rightWall}>
        <Box at={[x1 + 0.15, 1.3, cz]} size={[0.3, 2.6, d + 0.6]} color={wall} />
      </group>
      <group ref={frontWall}>
        <Box at={[cx, 0.2, z1 + 0.15]} size={[w + 0.6, 0.4, 0.3]} color={wall} />
      </group>
      {world.decor.map((it, i) => (
        <ItemView key={i} item={it} life={null!} />
      ))}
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
  const max = Math.max(0, ...Object.values(seats[r.id] || {}))
  const rows = Math.ceil((max + 1) / 4)
  const active = people.filter((p) => p.state === 'working').length,
    attention = people.filter((p) => p.state === 'attention').length,
    ready = people.filter((p) => p.state !== 'attention' && notices[p.id]).length
  const { t: tr, lang } = useT()
  const sign =
    tr('scene.active', { n: active }) +
    (attention ? ' · ' + tr('hud.waitingCount', { n: attention }) : '') +
    (ready ? ' · ' + tr('hud.doneCount', { n: ready }) : '')
  const inward = r.dir < 0 ? 0 : Math.PI
  const openEnd = r.front + r.dir * 1.2
  const sideLen = Math.abs(r.back - openEnd),
    sideZ = (r.back + openEnd) / 2
  const carpetFrom = r.front + r.dir * 0.9
  const whole = useRef<THREE.Group>(null)
  useAimable(whole)
  return (
    <group ref={whole} userData={{ aim: { kind: 'room', label: r.name } }}>
      <group
        onClick={(e) => {
          if (tapped(e)) select({ type: 'project', id: r.id })
        }}
      >
        <Box
          at={[r.x, 0.012, (carpetFrom + r.back) / 2]}
          size={[POD - 0.5, 0.02, Math.abs(r.back - carpetFrom) - 0.3]}
          color={`hsl(${r.hue} 32% 64%)`}
        />
        <Box at={[r.x, 0.55, r.back]} size={[POD, 1.1, 0.12]} color="#f2efe9" />
        {[-1, 1].map((s) => (
          <Box
            key={s}
            at={[r.x + (s * POD) / 2, 0.55, sideZ]}
            size={[0.12, 1.1, sideLen]}
            color="#f2efe9"
          />
        ))}
        <Model name="potted-olive-tree" at={[r.x - 2.15, 0, r.back - r.dir * 0.6]} />
        <Model name="tambour-cupboard" at={[r.x + 2.15, 0, r.back - r.dir * 0.3]} rotation={inward} />
        <Model
          name={r.hue % 2 === 0 ? 'table-lamp' : 'table-herb-pot'}
          at={[r.x + 2.28, 1.6, r.back - r.dir * 0.3]}
          rotation={inward}
        />
        <Model name="whiteboard" at={[r.x - 0.1, 0, r.back - r.dir * 0.08]} rotation={inward} />
        <RoomTag
          at={[r.x, 2.35, r.back]}
          width={r.width}
          title={r.name + ' · ' + sign}
        >
          {r.name} <b>{sign}</b>
        </RoomTag>
      </group>
      {Array.from({ length: rows }, (_, row) =>
        [0, 1].map((col) => {
          const center = deskRow(r, row)
          return (
            <group
              key={row + '-' + col}
              onClick={(e) => {
                if (!tapped(e)) return
                const slots = [row * 4 + col, row * 4 + col + 2]
                const preferred = slots[Number((e.point.z - center) * r.dir > 0)]
                const occupant =
                  people.find((p) => seats[r.id][p.id] === preferred) ||
                  people.find((p) => slots.includes(seats[r.id][p.id]))
                select(occupant ? { type: 'agent', id: occupant.id } : { type: 'project', id: r.id })
              }}
            >
              <Model name="bench-desk" at={[r.x + (col ? 1 : -1) * 0.82, 0, center]} />
            </group>
          )
        }),
      )}
      {people.map((p) => {
        const slot = seats[r.id][p.id],
          home = seatPos(r, slot),
          toward = seatToward(r, slot)
        const note = notices[p.id],
          seedN = hash(p.id)
        return (
          <group
            key={p.id}
            userData={{ aim: { kind: 'agent', label: firstName(p.id) } }}
            onClick={(e) => {
              if (tapped(e)) select({ type: 'agent', id: p.id })
            }}
          >
            <Model name="monitor-arm" at={[home[0] + 0.38, 0, home[2] + toward * 1.05]} rotation={toward === 1 ? Math.PI : 0} />
            <Model name="task-chair" at={home} rotation={toward === 1 ? 0 : Math.PI} />
            <Model name="laptop" at={[home[0], 0.72, home[2] + toward * 0.7]} rotation={toward === 1 ? Math.PI : 0} />
            {seedN % 3 === 0 && <Model name="office-mug" at={[home[0] - 0.42, 0.72, home[2] + toward * 0.62]} />}
            {seedN % 4 === 1 && <Model name="paper-stack" at={[home[0] - 0.45, 0.72, home[2] + toward * 0.75]} />}
            <mesh position={[home[0], 0.74, home[2] + toward * 0.65]}>
              <boxGeometry args={[1.45, 0.07, 0.68]} />
              <meshStandardMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
            {p.state === 'attention' ? (
              <AttentionPad at={[home[0], 0.025, home[2] + toward * 0.15]} />
            ) : (
              note && <AttentionPad at={[home[0], 0.025, home[2] + toward * 0.15]} color={READY} />
            )}
            <Tag
              at={[home[0], 1.25, home[2] + toward * 0.55]}
              small
              tone={p.state === 'attention' ? 'attention' : note ? 'ready' : undefined}
            >
              {stateLabel(lang, p.state)}
              {note ? ' ●' : ''}
            </Tag>
          </group>
        )
      })}
      {screens.map((t, i) => {
        const desk = Math.floor(i / 2),
          row = Math.floor(desk / 2),
          x = r.x + (desk % 2 ? 0.8 : -1) + (i % 2 ? 0.4 : -0.4),
          z = r.back - r.dir * (0.55 + row * 0.9)
        return (
          <group
            key={t.id}
            userData={{ aim: { kind: 'screen', label: t.title } }}
            onClick={(e) => {
              if (tapped(e)) select({ type: 'screen', id: t.id })
            }}
          >
            {i % 2 === 0 && <Model name="sit-stand-desk" at={[x + 0.4, 0, z]} rotation={inward} />}
            <Model name="laptop" at={[x, 0.72, z]} rotation={inward} />
          </group>
        )
      })}
    </group>
  )
}

// ---------- camera ----------

// Both views share one body, positioned by Camera before this frame runs.
function SelfBody() {
  const { avatar } = useAvatar()
  const make = use(loadPeople([avatar.model]))
  const model = useMemo(() => build(make, avatar), [make, avatar])
  const bones = useBones(model)
  const ref = useRef<THREE.Group>(null!)
  const body = useRef({ sit: 0, low: 0, walk: 0 })
  useFrame((_, delta) => {
    const g = ref.current
    g.visible = !!me.at
    if (!me.at) return
    g.position.set(me.at[0], 0, me.at[1])
    const b = body.current,
      dt = Math.min(delta, 0.1)
    b.sit = THREE.MathUtils.damp(b.sit, me.seat ? 1 : 0, 6, dt)
    b.low = THREE.MathUtils.damp(b.low, me.seat === 'low' ? 1 : 0, 6, dt)
    g.rotation.y = me.seat ? me.yaw : angleDamp(g.rotation.y, me.yaw, 16, dt)
    b.walk = THREE.MathUtils.damp(b.walk, me.walk, 14, dt)
    animate(bones, b, me.seat ? 'relax' : b.walk > 0.05 ? 'walk' : 'watch', now(), dt, 7, null)
  })
  return (
    <group ref={ref} name="self-body">
      <primitive object={model} />
    </group>
  )
}

// `seat`: the island spot the user is sitting on, if any
// `zoom`: the chosen camera distance, only in what is saved (the live value is Camera's `zoom` ref)
type Pose = { x: number; z: number; yaw: number; pitch: number; seat?: string; zoom?: number }
// Sitting on island seats: eye height per pose, reach, and how far the head turns.
const SEAT_EYE = { sit: 1.15, low: 0.85 } as const
const REACH = 2.5
const SEAT_TURN = (100 * Math.PI) / 180
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const WALK = 2.2 // m/s
// Look speed in radians per pixel: dragging (touch, or no capture) and the captured
// mouse, which moves much more per hand gesture and needs a gentler turn.
const DRAG_SPEED = 0.0045
const AIM_SPEED = 0.0018

function Camera({
  world,
  life,
  selection,
  snap,
  seats,
  view,
  mode,
  city,
}: {
  world: World
  life: Life
  selection: Selection
  snap: Packet
  seats: Seats
  view: number
  mode: View
  city: boolean
}) {
  const controls = useRef<any>(null)
  const { camera, size, gl, invalidate, scene } = useThree()
  const occlusion = useOcclusion()
  const initial = useRef(saved<{ eye: Point; at: Point } | null>('camera2', null)),
    started = useRef(false)
  const wanted = useRef<{ eye: THREE.Vector3; target: THREE.Vector3 } | null>(null)
  // agent the camera keeps up with while it walks around (until the user pans)
  const follow = useRef<string | null>(null)
  const agent = snap.people.find((p) => selection?.type === 'agent' && p.id === selection.id)
  const project =
    agent?.project ||
    (selection?.type === 'screen'
      ? snap.screens.find((t) => t.id === selection.id)?.project
      : selection?.id)
  const room = world.rooms.find((r) => r.id === project)
  const island = selection?.type === 'island' ? world.islands[Number(selection.id)] : undefined
  const [x0, z0, x1, z1] = world.bounds
  const entrance = cityEntrance(world.bounds)
  const frame = () => {
    const aspect = Math.max(0.4, size.width / size.height)
    const tanV = Math.tan(THREE.MathUtils.degToRad(20))
    let target = new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2 + 0.6)
    let dist = Math.max(((x1 - x0) / 2 + 1) / (tanV * aspect), ((z1 - z0) / 2 + 1) * 0.85 / tanV)
    let from = new THREE.Vector3(0.08, 0.82, 0.57).normalize()
    if (city && !selection) {
      target.setY(4).setZ(z0 - 5)
      dist = Math.max(68, dist * 1.45 + 12)
      from = new THREE.Vector3(0.18, 0.5, 0.85).normalize()
    }
    if (island) {
      target = new THREE.Vector3(island.x, 0, 0)
      dist = 11
    } else if (room) {
      target = new THREE.Vector3(room.x, 0, room.z)
      dist = 10.5
      from = new THREE.Vector3(0.25, 0.8, -room.dir * 0.62).normalize()
    }
    if (room && agent) {
      const live = where.get(agent.id)?.position
      const slot = seats[room.id]?.[agent.id] ?? 0
      const seat = seatPos(room, slot)
      target = live ? live.clone().setY(0) : new THREE.Vector3(seat[0], 0, seat[2])
      dist = 6.2
      if (live && Math.abs(live.z) < world.band) from = new THREE.Vector3(0.25, 0.8, 0.62).normalize()
    }
    follow.current = room && agent ? agent.id : null
    wanted.current = { target, eye: target.clone().add(from.multiplyScalar(dist)) }
  }

  // ---- third person ----
  const person = mode === 'person'
  // Third person stays inside the office: a pose saved out on the old sidewalk
  // comes back in, next to the door.
  const indoors = (p: Pose | null): Pose | null => {
    if (!p || p.z >= z0) return p
    const [x, z] = life.nav.snap([entrance.x, z0 + 0.6])
    return { x, z, yaw: 0, pitch: 0 }
  }
  const pose = useRef<Pose | null>(indoors(saved<Pose | null>('person', null)))
  // camera distance chosen with the wheel, +/− or the pad; kept with the pose
  const zoom = useRef(followDistance(saved<Pose | null>('person', null)?.zoom))
  const zoomEased = useRef(false)
  const keepPose = () => {
    if (!pose.current) return
    const { zoom: _old, ...where } = pose.current
    save('person', Math.abs(zoom.current - FOLLOW.initial) < 0.01 ? where : { ...where, zoom: Math.round(zoom.current * 100) / 100 })
  }
  // ---- sitting on the islands' sofas, pouffes and chairs ----
  const seatsHere = useMemo(
    () => new Map(world.islands.flatMap((i) => i.spots).filter((s) => s.pose !== 'stand').map((s) => [s.id, s])),
    [world],
  )
  const seatEye = (s: Spot) => (s.pose === 'low' ? 'low' : 'sit')
  const eyeY = useRef(EYE)
  const silhouette = useMemo(() => [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], [])
  const withinReach = (s: Spot) => {
    const p = pose.current
    return !!p && Math.hypot(s.x - p.x, s.z - p.z) <= REACH && seen(world.tall, [p.x, p.z], [s.x, s.z])
  }
  const sit = (s: Spot) => {
    const p = pose.current
    if (!p || !person) return false
    if (p.seat === s.id) return true
    if (!withinReach(s) || !life.claim(s.id)) return false
    pose.current = { x: s.x, z: s.z, yaw: s.face, pitch: 0, seat: s.id }
    me.seat = seatEye(s)
    keepPose()
    invalidate()
    return true
  }
  // back on one's feet at the seat's approach, facing the way the seat faces
  const stand = () => {
    const p = pose.current
    if (!p?.seat) return
    const s = seatsHere.get(p.seat)
    life.release()
    const [x, z] = life.nav.snap(s ? s.approach : [p.x, p.z])
    pose.current = { x, z, yaw: s ? s.face : p.yaw, pitch: p.pitch }
    me.seat = null
    keepPose()
    invalidate()
  }
  // reload (or a rebuilt floor): sit again if the seat is still free, else stand beside it
  useEffect(() => {
    const p = pose.current
    if (!p?.seat) return void (me.seat = null)
    const s = seatsHere.get(p.seat)
    if (s && life.claim(s.id)) {
      me.seat = seatEye(s)
      p.x = s.x
      p.z = s.z
      return
    }
    const [x, z] = life.nav.snap(s ? s.approach : [p.x, p.z])
    pose.current = { x, z, yaw: s ? s.face : p.yaw, pitch: 0 }
    me.seat = null
    keepPose()
  }, [life, seatsHere])
  const seatTargets = useRef<THREE.Group>(null)
  const { t: tr } = useT()
  // What the crosshair points at: the nearest named thing in sight (a free seat
  // within reach, an agent, a terminal, a room), never something behind a wall.
  const aimRay = useMemo(() => new THREE.Raycaster(), [])
  const aimClock = useRef(0)
  const inSight = (): Aim => {
    aimRay.setFromCamera(new THREE.Vector2(0, 0), camera)
    aimRay.near = aimNear(me.zoom)
    aimRay.far = aimRay.near + 14
    const targets = [...aimables, ...where.values()]
    if (seatTargets.current) targets.push(seatTargets.current)
    const eye = me.eye
    for (const h of aimRay.intersectObjects(targets, true)) {
      const short = h.point.clone().addScaledVector(aimRay.ray.direction, -0.3)
      if (!seen(world.tall, [eye.x, eye.z], [short.x, short.z])) return null
      const seat = h.object.userData.seat as string | undefined
      if (seat) {
        const spot = seatsHere.get(seat)
        if (spot && !pose.current?.seat && life.isFree(seat) && withinReach(spot)) return { kind: 'seat', label: tr('aim.sit') }
        continue
      }
      let o: THREE.Object3D | null = h.object
      while (o && !o.userData.aim) o = o.parent
      if (o) return o.userData.aim as Aim
    }
    return null
  }
  // the seats right in the middle of the view, nearest first
  const seatsInSight = () => {
    const g = seatTargets.current
    if (!g) return []
    const ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2(0, 0), camera)
    ray.near = aimNear(me.zoom)
    return ray
      .intersectObjects(g.children, false)
      .map((h) => seatsHere.get(h.object.userData.seat))
      .filter((s): s is Spot => !!s)
  }
  useEffect(() => {
    if (!person) return
    drive.seat = () => {
      if (pose.current?.seat) return stand()
      // a taken or out-of-reach seat in front doesn't hide a free one behind it
      for (const s of seatsInSight()) if (sit(s)) return
    }
    return () => {
      drive.seat = null
    }
  })
  const placed = useRef('') // the selection the user was last put next to
  const justLeft = useRef(false)
  // Puts the user next to the selection: in front of the agent wherever it is,
  // at the entrance of a room, at the edge of an island, or at one end of the band.
  const others = (except: string) =>
    [...where]
      .filter(([id]) => id !== except)
      .map(([, o]): [number, number] => [o.position.x, o.position.z])
  const arrive = (fade: boolean) => {
    const nav = life.nav,
      p = pose.current
    let spot: [number, number], at: [number, number]
    if (agent && room) {
      const body = where.get(agent.id)
      const slot = seats[room.id]?.[agent.id] ?? 0
      const seat = seatPos(room, slot)
      at = body ? [body.position.x, body.position.z] : [seat[0], seat[2]]
      const goal = life.goal(agent.id)
      // someone walking faces where they're going: stand beside the path, not on it
      const walking = !!(body && goal && Math.hypot(goal.x - at[0], goal.z - at[1]) > 0.3)
      const face = body ? body.rotation.y + (walking ? Math.PI / 2 : 0) : seatFace(room, slot)
      spot = vantage(nav, world.tall, at, face, 1.4, others(agent.id))
    } else if (room) {
      spot = nav.snap([room.x, room.front - room.dir * 1.0])
      at = [room.x, room.z]
    } else if (island) {
      at = [island.x, 0]
      spot = vantage(nav, world.tall, at, p ? Math.atan2(p.x - island.x, p.z) : 0, 3.2, others(''))
    } else {
      spot = nav.snap([x0 + 1.6, 0])
      at = [x1, 0]
    }
    const dx = at[0] - spot[0],
      dz = at[1] - spot[1]
    const next: Pose = {
      x: spot[0],
      z: spot[1],
      yaw: agent ? facePoint(dx, 0, dz).yaw : Math.atan2(dx, dz),
      pitch: 0,
    }
    const go = () => {
      if (pose.current?.seat) life.release()
      me.seat = null
      pose.current = next
      keepPose()
      invalidate()
    }
    if (fade && drive.flash) {
      drive.flash()
      setTimeout(go, 120)
    } else go()
  }
  const selectionKey = (selection?.type || '') + ':' + (selection?.id || '') + ':' + view
  const frameNow = useRef(frame)
  frameNow.current = person ? () => arrive(true) : frame
  useEffect(() => {
    drive.reframe = () => frameNow.current()
    return () => {
      drive.reframe = null
    }
  }, [])
  useEffect(() => {
    me.on = person
    me.target = person && agent ? agent.id : null
  }, [person, agent?.id])
  useEffect(() => () => void (me.on = false), [])
  // dev only: lets tests/browser.mjs read where the camera and the agents are
  useEffect(() => {
    if (!import.meta.env.DEV) return
    // yaw 0 looks towards +Z
    const place = (x: number, z: number, yaw = 0, pitch = 0) => {
      if (pose.current?.seat) life.release()
      me.seat = null
      pose.current = { x, z, yaw, pitch }
      keepPose()
      invalidate()
    }
    ;(window as any).officeCamera = () => ({
      eye: camera.position.toArray(),
      dir: camera.getWorldDirection(new THREE.Vector3()).toArray(),
      agents: Object.fromEntries([...where].map(([id, o]) => [id, [o.position.x, o.position.z]])),
      obstacles: world.obstacles,
      target: me.target,
      occluded: occlusion ? [...occlusion.units].filter((u) => u.factor < 1).length : 0,
      faces: Object.fromEntries([...where].map(([id, o]) => [id, o.rotation.y])),
      goals: Object.fromEntries([...where.keys()].map((id) => [id, life.goal(id)?.key ?? null])),
      bounds: world.bounds,
      door: [entrance.x, world.bounds[1]],
      cats: (() => {
        const out: [number, number][] = []
        scene.traverse((o) => void (o.userData.aim?.kind === 'cat' && out.push([o.position.x, o.position.z])))
        return out
      })(),
      // the user's own character (SelfBody)
      self: (() => {
        const o = scene.getObjectByName('self-body')
        return o ? { at: [o.position.x, o.position.z], visible: o.visible, seat: me.seat, walk: me.walk, eye: me.eye.toArray() } : null
      })(),
      seats: [...seatsHere.values()].map((s) => ({ id: s.id, x: s.x, z: s.z, face: s.face, pose: s.pose, approach: s.approach, free: life.isFree(s.id) })),
      pointOnScreen: (x: number, y: number, z: number) => {
        const v = new THREE.Vector3(x, y, z).project(camera),
          r = gl.domElement.getBoundingClientRect()
        return v.z < 1 ? [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height] : null
      },
      place,
      facePoint: (x: number, z: number, tx: number, ty: number, tz: number) => {
        const { yaw, pitch } = facePoint(tx - x, ty - EYE, tz - z)
        place(x, z, yaw, pitch)
      },
      // pixel position of an agent's chest on the canvas
      screenOf: (id: string) => {
        const o = where.get(id)
        if (!o) return null
        const v = o.position.clone().setY(1.1).project(camera),
          r = gl.domElement.getBoundingClientRect()
        return v.z < 1 ? [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height] : null
      },
    })
  }, [world, camera, gl, scene, life])
  // entering or leaving third person
  const modeWas = useRef<View | null>(null)
  useEffect(() => {
    const was = modeWas.current
    modeWas.current = mode
    if (was === null || was === mode || !controls.current) return
    if (person) {
      occlusion?.reset()
      // remember the orbit framing, to come back to it
      save('camera2', { eye: camera.position.toArray(), at: controls.current.target.toArray() })
      wanted.current = null
      follow.current = null
      placed.current = selectionKey
      arrive(false)
    } else {
      keepPose()
      const back = saved<{ eye: Point; at: Point } | null>('camera2', null)
      if (back) {
        camera.position.set(...back.eye)
        controls.current.target.set(...back.at)
        controls.current.update()
      } else frame()
      placed.current = ''
      justLeft.current = true
    }
  }, [mode])
  // Looking around. With a mouse, the first click on the scene captures it
  // (pointer lock): the view follows the mouse, the crosshair aims from the
  // middle, and that first click selects nothing. Esc (the browser) or Tab
  // release it. Touch, or a browser that refuses the capture, drags to look.
  useEffect(() => {
    if (!person) return
    const el = gl.domElement
    let last: [number, number] | null = null
    // capturing: this press asked for the capture; pending: the browser hasn't answered yet
    let capturing = false,
      pending = false
    const locked = () => document.pointerLockElement === el
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      const p = pose.current
      if (locked()) {
        if (p) lock.down = lock.now = { yaw: p.yaw, pitch: p.pitch }
        return
      }
      last = [e.clientX, e.clientY]
      capturing = false
      if (e.pointerType === 'mouse' && el.requestPointerLock) {
        capturing = pending = true
        try {
          const asked = el.requestPointerLock() as unknown as Promise<void> | undefined
          asked?.catch?.(() => (pending = false))
        } catch {
          capturing = pending = false
        }
      }
    }
    // the click that captures the mouse (or is still waiting for it) doesn't
    // select what is under it; a refused capture leaves clicks alone
    const click = (e: MouseEvent) => {
      if (!capturing) return
      capturing = false
      if (!pending && !locked()) return
      e.stopPropagation()
      e.preventDefault()
    }
    const changed = () => {
      pending = false
      if (locked()) last = null
      else keepPose()
    }
    const refused = () => (pending = false)
    const tab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !locked()) return
      e.preventDefault()
      document.exitPointerLock()
    }
    const move = (e: PointerEvent) => {
      const p = pose.current
      if (!p) return
      let dx: number, dy: number
      if (locked()) {
        dx = e.movementX * AIM_SPEED
        dy = e.movementY * AIM_SPEED
      } else if (last) {
        dx = (e.clientX - last[0]) * DRAG_SPEED
        dy = (e.clientY - last[1]) * DRAG_SPEED
      } else return
      // as in games, the gaze follows the pointer: left looks left, up looks up
      p.yaw -= dx
      const chair = p.seat ? seatsHere.get(p.seat) : undefined
      if (chair) p.yaw = chair.face + Math.max(-SEAT_TURN, Math.min(SEAT_TURN, wrap(p.yaw - chair.face)))
      p.pitch = tilt(p.pitch - dy)
      lock.now = { yaw: p.yaw, pitch: p.pitch }
      if (last) last = [e.clientX, e.clientY]
      invalidate()
    }
    const up = () => {
      if (!last) return
      last = null
      keepPose()
    }
    // the wheel brings the camera closer to the character or farther away
    let wheelSave = 0
    const wheel = (e: WheelEvent) => {
      if (!pose.current) return
      e.preventDefault()
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1)
      zoom.current = followDistance(zoom.current * Math.exp(dy * 0.0015))
      invalidate()
      clearTimeout(wheelSave)
      wheelSave = window.setTimeout(() => {
        wheelSave = 0
        keepPose()
      }, 400)
    }
    el.addEventListener('wheel', wheel, { passive: false })
    el.addEventListener('pointerdown', down)
    window.addEventListener('click', click, true)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('keydown', tab, true)
    document.addEventListener('pointerlockchange', changed)
    document.addEventListener('pointerlockerror', refused)
    return () => {
      el.removeEventListener('wheel', wheel)
      if (wheelSave) {
        clearTimeout(wheelSave)
        keepPose()
      }
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('click', click, true)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('keydown', tab, true)
      document.removeEventListener('pointerlockchange', changed)
      document.removeEventListener('pointerlockerror', refused)
      // leaving third person lets go of the mouse
      if (locked()) document.exitPointerLock()
      aim.set(null)
    }
  }, [person, gl])
  // selecting an agent lets go of the mouse, to read and type in the conversation
  useEffect(() => {
    if (agent && document.pointerLockElement === gl.domElement) document.exitPointerLock()
  }, [agent?.id])
  const layout =
    world.rooms.map((r) => `${r.id}:${r.x}:${r.z}`).join('|') + '|' + world.bounds.join(',')
  const loaded = snap.at > 0
  const lastLayout = useRef(layout)
  const lastView = useRef(view)
  const lastCity = useRef(city)
  useEffect(() => {
    if (lastCity.current === city) return
    lastCity.current = city
    if (!person && !selection) frame()
  }, [city, person, selection])
  useEffect(() => {
    const rebuilt = lastLayout.current !== layout
    const reframed = lastView.current !== view
    lastLayout.current = layout
    lastView.current = view
    if (!world.rooms.length && !started.current && !loaded) return
    if (person) {
      // teleport when the selection (or the reframe button) or world layout changes
      if (!rebuilt && placed.current === selectionKey) return
      const first = !started.current
      placed.current = selectionKey
      started.current = true
      if (first && pose.current) return // reload: keep the saved position
      // Closing a room/conversation keeps the user standing where they are.
      if (!selection && !reframed && !first) return
      arrive(!first)
      return
    }
    if (justLeft.current) {
      justLeft.current = false
      started.current = true
      return
    }
    if (!started.current && initial.current && !selection) {
      camera.position.set(...initial.current.eye)
      controls.current.target.set(...initial.current.at)
      started.current = true
      return
    }
    // Closing a conversation, room details, or hiding a project keeps the camera
    // right where it is unless an explicit reframe (home) was requested.
    if (started.current && !selection && !reframed) {
      wanted.current = null
      follow.current = null
      if (controls.current) remember()
      return
    }
    started.current = true
    frame()
  }, [selection?.type, selection?.id, view, layout, size.width, size.height, person, loaded])
  const remember = () =>
    save('camera2', { eye: camera.position.toArray(), at: controls.current.target.toArray() })
  const driving = useRef(false)
  // where the user's body stands before they ever used third person: one end of the band
  const home = useMemo(() => life.nav.snap([x0 + 1.6, 0]), [life, x0])
  useFrame((_, dt) => {
    const c = controls.current
    if (!c) return
    const body = pose.current
    const chair = body?.seat && me.seat ? seatsHere.get(body.seat) : undefined
    seated.set(person && !!chair)
    me.at = chair ? [chair.x, chair.z] : body ? [body.x, body.z] : home
    me.yaw = chair ? chair.face : body ? body.yaw : Math.PI / 2
    me.walk = 0
    const a = drive.axes()
    if (person) {
      // walking off a seat stands up first
      if (pose.current?.seat && (a.x || a.z)) stand()
      const p = pose.current
      if (!p) return
      if (a.turn) p.yaw += a.turn * 1.1 * dt
      if (p.seat && chair) p.yaw = chair.face + Math.max(-SEAT_TURN, Math.min(SEAT_TURN, wrap(p.yaw - chair.face)))
      me.yaw = p.seat && chair ? chair.face : p.yaw
      if (a.x || a.z) {
        const x = p.x, z = p.z
        // forward is (sin yaw, cos yaw); right is (-cos yaw, sin yaw)
        const sy = Math.sin(p.yaw),
          cy = Math.cos(p.yaw),
          step = WALK * Math.min(dt, 0.25) / Math.hypot(a.x, a.z)
        const bodies = [...where.values()].map((o): [number, number] => [o.position.x, o.position.z])
        ;[p.x, p.z] = stepPerson(life.nav, [p.x, p.z], [(sy * a.z - cy * a.x) * step, (cy * a.z + sy * a.x) * step], bodies)
        const dx = p.x - x, dz = p.z - z
        me.walk = Math.min(1, Math.hypot(dx, dz) / Math.max(0.001, WALK * Math.min(dt, 0.25)))
        if (me.walk > 0.05) me.yaw = Math.atan2(dx, dz)
      }
      me.at = [p.x, p.z]
      // +/−, PageUp/PageDown and the pad's zoom buttons, like the wheel
      if (a.zoom) zoom.current = followDistance(zoom.current * Math.exp(-a.zoom * 1.1 * dt))
      if (a.turn || a.x || a.z || a.zoom) driving.current = true
      else if (driving.current) {
        driving.current = false
        keepPose()
      }
      p.pitch = tilt(p.pitch)
      const want = p.seat && chair ? SEAT_EYE[seatEye(chair)] : EYE
      eyeY.current = Math.abs(eyeY.current - want) < 0.002 ? want : THREE.MathUtils.damp(eyeY.current, want, 10, dt)
      if (eyeY.current !== want) invalidate()
      me.eye.set(p.x, eyeY.current, p.z)
      // Cast to the head and both sides of the lower torso. A single
      // centre ray misses adjacent lockers and low sofa backs.
      silhouette[0].copy(me.eye)
      const half = 0.43, hip = eyeY.current - 0.84
      const rx = Math.cos(p.yaw) * half, rz = -Math.sin(p.yaw) * half
      silhouette[1].set(p.x - rx, hip, p.z - rz)
      silhouette[2].set(p.x + rx, hip, p.z + rz)
      // ease the camera to the chosen distance (straight there on load)
      const far = zoom.current
      me.zoom = !zoomEased.current || Math.abs(me.zoom - far) < 0.002 ? far : THREE.MathUtils.damp(me.zoom, far, 12, dt)
      zoomEased.current = true
      if (me.zoom !== far) invalidate()
      followCamera(camera, me.eye, p.yaw, p.pitch, me.zoom)
      if (document.pointerLockElement === gl.domElement) {
        aimClock.current += dt
        if (aimClock.current > 0.1) {
          aimClock.current = 0
          aim.set(inSight())
        }
      } else aim.set(null)
      return
    }
    if (a.x || a.z || a.turn || a.zoom) {
      // pad / keyboard: move along the floor relative to where the camera looks
      if (a.x || a.z) follow.current = null
      if (!follow.current) wanted.current = null
      driving.current = true
      const offset = camera.position.clone().sub(c.target)
      const dist = offset.length()
      const flat = Math.hypot(offset.x, offset.z) || 1
      const fx = -offset.x / flat,
        fz = -offset.z / flat
      const step = Math.max(2.5, dist * 0.5) * dt
      const explore = city && !selection
      const margin = explore ? 200 : 2
      c.target.x = THREE.MathUtils.clamp(c.target.x + (fx * a.z - fz * a.x) * step, x0 - margin, x1 + margin)
      c.target.z = THREE.MathUtils.clamp(c.target.z + (fz * a.z + fx * a.x) * step, z0 - margin, z1 + margin)
      if (a.turn) offset.applyAxisAngle(THREE.Object3D.DEFAULT_UP, a.turn * 1.1 * dt)
      if (a.zoom) offset.setLength(Math.min(400, Math.max(2.5, dist * Math.exp(-a.zoom * 1.1 * dt))))
      camera.position.copy(c.target).add(offset)
      if (wanted.current) wanted.current.eye.copy(wanted.current.target).add(offset)
      c.update()
      if (!follow.current) return
    }
    if (driving.current) {
      driving.current = false
      remember()
    }
    const live = follow.current && where.get(follow.current)?.position
    if (live) {
      const goal = new THREE.Vector3(live.x, 0, live.z)
      if (wanted.current) {
        // still flying in: aim the flight at where the agent is now
        const d = goal.sub(wanted.current.target)
        wanted.current.target.add(d)
        wanted.current.eye.add(d)
      } else {
        const d = goal.sub(c.target).multiplyScalar(1 - Math.exp(-dt * 4))
        if (d.lengthSq() > 1e-8) {
          c.target.add(d)
          camera.position.add(d)
          c.update()
        }
      }
    }
    if (!wanted.current) return
    const { eye, target } = wanted.current,
      k = 1 - Math.exp(-dt * 6)
    camera.position.lerp(eye, k)
    c.target.lerp(target, k)
    if (camera.position.distanceTo(eye) < 0.015) wanted.current = null
    c.update()
  }, -0.5)
  useFrame((_, dt) => {
    const c = controls.current
    if (!c || !occlusion) return
    if (person) occlusion.update(camera.position, silhouette, dt, true, me.seat ? 0.09 : 0)
    else occlusion.update(camera.position, c.target, dt, true)
  })
  return (
    <>
    {person && (
      <group ref={seatTargets}>
        {[...seatsHere.values()].map((s) => (
          <mesh
            key={s.id}
            position={[s.x, 0.45, s.z]}
            userData={{ seat: s.id }}
            onClick={(e) => {
              if (tapped(e) && sit(s)) e.stopPropagation()
            }}
          >
            <boxGeometry args={[0.6, 0.9, 0.6]} />
            <meshBasicMaterial visible={false} />
          </mesh>
        ))}
      </group>
    )}
    <OrbitControls
      ref={controls}
      makeDefault
      enabled={!person}
      maxPolarAngle={Math.PI * 0.46}
      minDistance={2.5}
      maxDistance={400}
      onStart={() => {
        wanted.current = null
      }}
      onEnd={() => !person && remember()}
    />
    </>
  )
}
function AnimationClock() {
  const invalidate = useThree((state) => state.invalidate)
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) invalidate()
    }, 1000 / 30)
    return () => clearInterval(timer)
  }, [invalidate])
  return null
}

// Feeds the agents' states into the director twice a second.
function Director({ life, members }: { life: Life; members: Member[] }) {
  const last = useRef(-1)
  const seen = useRef<Life | null>(null)
  useFrame(() => {
    const t = now()
    if (seen.current === life && t - last.current < 0.5) return
    seen.current = life
    last.current = t
    life.update(members, t)
  })
  return null
}
const MODES: Record<string, Member['mode']> = {
  working: 'desk',
  attention: 'ask',
  done: 'free',
  idle: 'free',
  sleeping: 'sleep',
  unknown: 'frozen',
}

export function OfficeScene({
  snap,
  seats,
  selection,
  select,
  notices,
  view,
  look,
  mode,
  city,
  cityTime,
  lang = 'pt-BR',
}: {
  lang?: Lang
  snap: Packet
  seats: Seats
  selection: Selection
  select: Select
  notices: Notices
  view: number
  look: Look
  mode: View
  city: boolean
  cityTime: CityTimeMode
}) {
  const t = look.tokens
  const shape = JSON.stringify([
    snap.projects.map((p) => [p.id, p.name]),
    seats,
    snap.screens.map((s) => s.project),
  ])
  const world = useMemo(() => buildWorld(snap, seats), [shape])
  const life = useMemo(() => new Life(world), [world])
  const desks = useMemo(() => {
    const out = new Map<string, { desk: Desk; room: Room }>()
    for (const p of snap.people) {
      const room = world.rooms.find((r) => r.id === p.project)
      const slot = seats[p.project]?.[p.id]
      if (!room || slot === undefined) continue
      const [x, , z] = seatPos(room, slot),
        toward = seatToward(room, slot)
      out.set(p.id, {
        room,
        desk: { x, z, face: seatFace(room, slot), approach: [x, z - toward * 0.6], block: room.block },
      })
    }
    return out
  }, [snap.people, world, seats])
  const members = useMemo(
    () =>
      snap.people
        .filter((p) => desks.has(p.id))
        .map((p) => {
          const mode = MODES[p.state] || 'frozen'
          // an unread reply keeps the agent at the desk until it is selected
          return { id: p.id, mode: mode === 'free' && notices[p.id] ? 'wait' : mode, desk: desks.get(p.id)!.desk }
        }),
    [snap.people, desks, notices],
  )
  return (
    <Canvas
      camera={{ position: [4, 30, 26], fov: 40, near: 0.1, far: 700 }}
      dpr={[1, 1.5]}
      frameloop="demand"
      gl={{ antialias: true }}
      // with the mouse captured, clicks and hovers aim from the middle of the view
      events={(store) => ({
        ...pointerEvents(store),
        compute(event, state) {
          const [x, y] = pointerNdc(
            event.offsetX,
            event.offsetY,
            state.size.width,
            state.size.height,
            document.pointerLockElement === state.gl.domElement,
          )
          state.pointer.set(x, y)
          state.raycaster.near = me.on ? aimNear(me.zoom) : 0
          state.raycaster.setFromCamera(state.pointer, state.camera)
        },
      })}
    >
      <LangProvider lang={lang}>
      <InPerson value={mode === 'person'}>
        <OcclusionProvider>
          <AnimationClock />
        <Director life={life} members={members} />
        {city ? <CitySky officeBounds={world.bounds} timeMode={cityTime} /> : (
          <>
            <color attach="background" args={[t['--background']]} />
            <hemisphereLight
              intensity={look.dark ? 1.35 : 1.7}
              args={look.dark ? ['#dfe6ff', '#3a3f4b'] : ['#fffbee', '#a6b5a2']}
            />
            <directionalLight position={[8, 18, 10]} intensity={look.dark ? 1.5 : 1.8} />
          </>
        )}
        {city ? (
          <Suspense fallback={null}>
            <City bounds={world.bounds} dark={look.dark} timeMode={cityTime} />
            <HorizonClouds />
          </Suspense>
        ) : (
          <gridHelper
            key={t['--border'] + t['--muted']}
            args={[260, 130, t['--border'], t['--muted']]}
            position-y={-0.25}
          />
        )}
        <Suspense fallback={null}>
          <Building world={world} city={city} />
          {world.islands.map((i) => (
            <IslandView key={i.index} island={i} life={life} select={select} />
          ))}
          {world.rooms.map((r) => (
            <RoomView key={r.id} room={r} snap={snap} seats={seats} select={select} notices={notices} />
          ))}
        </Suspense>
        {/* one boundary per agent: loading a model never hides the others */}
        {snap.people.map((p) => {
          const d = desks.get(p.id)
          return d ? (
            <Suspense key={p.id} fallback={null}>
              <Avatar
                person={p}
                room={d.room}
                desk={d.desk}
                life={life}
                select={select}
                note={notices[p.id]}
              />
            </Suspense>
          ) : null
        })}
          <Suspense fallback={null}>
            {world.cats.map((cat) => (
              <OfficeCat key={cat.id} cat={cat} spots={world.catSpots} life={life} />
            ))}
          </Suspense>
          <Suspense fallback={null}>
            <SelfBody />
          </Suspense>
          <Camera
            world={world}
            life={life}
            selection={selection}
            snap={snap}
            seats={seats}
            view={view}
            mode={mode}
            city={city}
          />
        </OcclusionProvider>
      </InPerson>
      </LangProvider>
    </Canvas>
  )
}
