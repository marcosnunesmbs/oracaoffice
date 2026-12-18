// Office life: where each agent wants to be, and how to walk there.
// Pure logic (no React, no three.js) so it can be tested in Node.
import type { Act, Pose, Rect, Spot, World } from './world'
import { BAND, hash } from './world'

type XZ = [number, number]

// Occupancy grid with A* and line-of-sight smoothing.
export class Nav {
  readonly cols: number
  readonly rows: number
  private blocked: Uint8Array
  constructor(
    readonly bounds: Rect,
    obstacles: Rect[],
    readonly cell = 0.2,
    radius = 0.22,
  ) {
    this.cols = Math.ceil((bounds[2] - bounds[0]) / cell)
    this.rows = Math.ceil((bounds[3] - bounds[1]) / cell)
    this.blocked = new Uint8Array(this.cols * this.rows)
    for (let c = 0; c < this.cols; c++)
      for (let r = 0; r < this.rows; r++)
        if (c === 0 || r === 0 || c === this.cols - 1 || r === this.rows - 1)
          this.blocked[r * this.cols + c] = 1
    for (const [ax, az, bx, bz] of obstacles) {
      const c0 = this.col(ax - radius),
        c1 = this.col(bx + radius),
        r0 = this.row(az - radius),
        r1 = this.row(bz + radius)
      for (let r = Math.max(0, r0); r <= Math.min(this.rows - 1, r1); r++)
        for (let c = Math.max(0, c0); c <= Math.min(this.cols - 1, c1); c++)
          this.blocked[r * this.cols + c] = 1
    }
  }
  private col(x: number) {
    return Math.floor((x - this.bounds[0]) / this.cell)
  }
  private row(z: number) {
    return Math.floor((z - this.bounds[1]) / this.cell)
  }
  private center(i: number): XZ {
    return [
      this.bounds[0] + ((i % this.cols) + 0.5) * this.cell,
      this.bounds[1] + (Math.floor(i / this.cols) + 0.5) * this.cell,
    ]
  }
  private index(x: number, z: number) {
    const c = Math.min(this.cols - 1, Math.max(0, this.col(x))),
      r = Math.min(this.rows - 1, Math.max(0, this.row(z)))
    return r * this.cols + c
  }
  free(x: number, z: number) {
    const c = this.col(x),
      r = this.row(z)
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return false
    return !this.blocked[r * this.cols + c]
  }
  private nearest(i: number) {
    if (!this.blocked[i]) return i
    const seen = new Set([i]),
      queue = [i]
    while (queue.length) {
      const j = queue.shift()!
      if (!this.blocked[j]) return j
      const c = j % this.cols
      for (const n of [j - 1, j + 1, j - this.cols, j + this.cols]) {
        if (n < 0 || n >= this.blocked.length || seen.has(n)) continue
        if ((n === j - 1 && c === 0) || (n === j + 1 && c === this.cols - 1))
          continue
        seen.add(n)
        queue.push(n)
      }
    }
    return i
  }
  // The point itself when free, else the centre of the closest free cell.
  snap(p: XZ): XZ {
    return this.free(...p) ? p : this.center(this.nearest(this.index(...p)))
  }
  clear(a: XZ, b: XZ) {
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (this.cell * 0.5))
    for (let s = 0; s <= steps; s++) {
      const t = steps ? s / steps : 0
      if (!this.free(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
        return false
    }
    return true
  }
  // Path between two points; endpoints inside furniture snap to free cells.
  path(from: XZ, to: XZ): XZ[] {
    const start = this.nearest(this.index(...from)),
      goal = this.nearest(this.index(...to))
    const n = this.blocked.length
    const g = new Float32Array(n).fill(Infinity),
      came = new Int32Array(n).fill(-1),
      closed = new Uint8Array(n)
    const heap: [number, number][] = []
    const push = (i: number, f: number) => {
      heap.push([f, i])
      let k = heap.length - 1
      while (k > 0) {
        const p = (k - 1) >> 1
        if (heap[p][0] <= heap[k][0]) break
        ;[heap[p], heap[k]] = [heap[k], heap[p]]
        k = p
      }
    }
    const pop = () => {
      const top = heap[0],
        last = heap.pop()!
      if (heap.length) {
        heap[0] = last
        let k = 0
        for (;;) {
          const l = k * 2 + 1,
            r = l + 1
          let m = k
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r
          if (m === k) break
          ;[heap[m], heap[k]] = [heap[k], heap[m]]
          k = m
        }
      }
      return top[1]
    }
    const gc = goal % this.cols,
      gr = Math.floor(goal / this.cols)
    const h = (i: number) => {
      const dx = Math.abs((i % this.cols) - gc),
        dz = Math.abs(Math.floor(i / this.cols) - gr)
      return Math.max(dx, dz) + 0.414 * Math.min(dx, dz)
    }
    g[start] = 0
    push(start, h(start))
    let found = start === goal
    while (heap.length && !found) {
      const i = pop()
      if (closed[i]) continue
      closed[i] = 1
      if (i === goal) {
        found = true
        break
      }
      const c = i % this.cols,
        r = Math.floor(i / this.cols)
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue
          const nc = c + dx,
            nr = r + dz
          if (nc < 0 || nr < 0 || nc >= this.cols || nr >= this.rows) continue
          const j = nr * this.cols + nc
          if (this.blocked[j] || closed[j]) continue
          if (dx && dz && (this.blocked[r * this.cols + nc] || this.blocked[nr * this.cols + c]))
            continue
          const cost = g[i] + (dx && dz ? 1.414 : 1)
          if (cost < g[j]) {
            g[j] = cost
            came[j] = i
            push(j, cost + h(j))
          }
        }
    }
    if (!found) return [to]
    const cells: XZ[] = []
    for (let i = goal; i !== -1; i = came[i]) cells.unshift(this.center(i))
    // string pulling, up to the exact target (not just its cell centre, which
    // could let the last leg clip a corner)
    const out: XZ[] = []
    let anchor: XZ = from,
      prev: XZ = from
    for (const p of [...cells.slice(1), to]) {
      if (!this.clear(anchor, p)) {
        out.push(prev)
        anchor = prev
      }
      prev = p
    }
    out.push(to)
    return out
  }
}

// ---- First person: the user walking around and arriving next to someone ----

const STEP = 0.1 // longest sub-step, so a fast frame can't skip a thin partition

// Moves the user by `delta`, stopping at furniture and walls and sliding along
// them when the move is diagonal. Someone standing in a blocked cell (an old
// saved position after the floor changed) is first put on the closest free one.
export function stepPerson(nav: Nav, from: XZ, delta: XZ): XZ {
  const len = Math.hypot(delta[0], delta[1])
  let [x, z] = nav.snap(from)
  if (!len) return [x, z]
  const n = Math.ceil(len / STEP),
    dx = delta[0] / n,
    dz = delta[1] / n
  for (let i = 0; i < n; i++) {
    const ok = (a: number, b: number) => nav.free(a, b)
    if (ok(x + dx, z + dz)) {
      x += dx
      z += dz
    } else if (dx && ok(x + dx, z)) x += dx
    else if (dz && ok(x, z + dz)) z += dz
    else break
  }
  return [x, z]
}

function crosses([x0, z0, x1, z1]: Rect, a: XZ, b: XZ) {
  let t0 = 0,
    t1 = 1
  for (const [p, d, lo, hi] of [
    [a[0], b[0] - a[0], x0, x1],
    [a[1], b[1] - a[1], z0, z1],
  ]) {
    if (Math.abs(d) < 1e-9) {
      if (p < lo || p > hi) return false
      continue
    }
    let u = (lo - p) / d,
      v = (hi - p) / d
    if (u > v) [u, v] = [v, u]
    t0 = Math.max(t0, u)
    t1 = Math.min(t1, v)
    if (t0 > t1) return false
  }
  return true
}
// Whether a standing person at `a` sees `b`: only parts taller than the eye
// (shelves, trees, booths…) block the view; desks and sofas don't.
export function seen(tall: Rect[], a: XZ, b: XZ) {
  return !tall.some((r) => crosses(r, a, b))
}

// Where to put the user so they stand about `ring` metres from `target`, on a
// free cell from which the target is visible. Tries the direction `face`
// (radians, 0 = +Z, as a body's rotation) first, then alternates around it;
// falls back to other distances and finally to the closest usable point.
// `avoid` holds other people, so the user doesn't land on top of someone.
export function vantage(
  nav: Nav,
  tall: Rect[],
  target: XZ,
  face: number,
  ring = 1.4,
  avoid: XZ[] = [],
): XZ {
  const at = (r: number, a: number): XZ => [target[0] + Math.sin(a) * r, target[1] + Math.cos(a) * r]
  const good = (p: XZ) =>
    nav.free(...p) &&
    seen(tall, p, target) &&
    avoid.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.75)
  // in front of or beside the target first (where it can turn to the user),
  // at any distance, and only then behind it
  for (const [from, to] of [
    [0, 4],
    [5, 8],
  ])
    for (const r of [ring, 1.0, 1.8, 2.4])
      for (let k = from; k <= to; k++)
        for (const sign of k && k < 8 ? [1, -1] : [1]) {
          const p = at(r, face + (sign * k * Math.PI) / 8)
          if (good(p)) return p
        }
  for (let r = 0.6; r <= 8; r += nav.cell)
    for (let k = 0; k < 32; k++) {
      const p = at(r, face + (k * Math.PI) / 16)
      if (good(p)) return p
    }
  for (let r = 0; r <= 8; r += nav.cell)
    for (let k = 0; k < 32; k++) {
      const p = at(r, (k * Math.PI) / 16)
      if (nav.free(...p)) return p
    }
  return target
}

export type Goal = {
  key: string
  x: number
  z: number
  face: number
  pose: Pose
  act: Act
  approach?: XZ
  spot?: Spot
  partner?: string
  lead?: boolean
  since: number
}
export type Desk = { x: number; z: number; face: number; approach: XZ; block: number }
// wait: finished turn not read yet; stays seated at the desk until the user selects it
export type Mode = 'desk' | 'ask' | 'wait' | 'free' | 'sleep' | 'frozen'
export type Member = { id: string; mode: Mode; desk: Desk }

const BREAK_MIN = 20,
  BREAK_MAX = 60
// After the user reads a finished turn the agent stays seated this long before roaming.
const READ_MIN = 8,
  READ_MAX = 20

// Picks what idle agents do: a free spot on a nearby island for 20–60 s, or a
// chat with another idle agent somewhere in the band.
export class Life {
  private goals = new Map<string, Goal>()
  private until = new Map<string, number>()
  private taken = new Map<string, string>()
  readonly nav: Nav
  constructor(
    readonly world: World,
    private rng: () => number = Math.random,
  ) {
    this.nav = new Nav(world.bounds, world.obstacles)
  }
  goal(id: string) {
    return this.goals.get(id)
  }
  // Agents on the other spots of the same group (table, ping-pong) who arrived.
  mates(spot: Spot, self: string) {
    if (!spot.group) return []
    return [...this.taken]
      .filter(([sid, who]) => who !== self && sid !== spot.id)
      .map(([sid, who]) => ({ spot: this.spot(sid), who }))
      .filter((m) => m.spot?.group === spot.group)
      .map((m) => m.who)
  }
  occupied(group: string) {
    return [...this.taken.keys()].filter((sid) => this.spot(sid)?.group === group)
      .length
  }
  private spot(id: string) {
    for (const i of this.world.islands)
      for (const s of i.spots) if (s.id === id) return s
  }
  private between(a: number, b: number) {
    return a + (b - a) * this.rng()
  }
  private release(id: string) {
    const g = this.goals.get(id)
    if (g?.spot && this.taken.get(g.spot.id) === id) this.taken.delete(g.spot.id)
    if (g?.partner) {
      const other = this.goals.get(g.partner)
      if (other?.partner === id) this.until.set(g.partner, 0)
    }
  }
  private set(id: string, goal: Goal, until = Infinity) {
    const old = this.goals.get(id)
    if (old?.key === goal.key) {
      this.until.set(id, until)
      return
    }
    this.release(id)
    if (goal.spot) this.taken.set(goal.spot.id, id)
    this.goals.set(id, goal)
    this.until.set(id, until)
  }
  private deskGoal(m: Member, act: Act, now: number): Goal {
    return {
      key: 'desk:' + act,
      x: m.desk.x,
      z: m.desk.z,
      face: m.desk.face,
      pose: 'sit',
      act,
      approach: m.desk.approach,
      since: now,
    }
  }
  private spotGoal(s: Spot, now: number, act = s.act): Goal {
    return {
      key: 'spot:' + s.id + ':' + act,
      x: s.x,
      z: s.z,
      face: s.face,
      pose: s.pose,
      act,
      approach: s.approach,
      spot: s,
      since: now,
    }
  }
  update(members: Member[], now: number) {
    const ids = new Set(members.map((m) => m.id))
    for (const id of [...this.goals.keys()])
      if (!ids.has(id)) {
        this.release(id)
        this.goals.delete(id)
        this.until.delete(id)
      }
    const free = members.filter((m) => m.mode === 'free')
    for (const m of members) {
      const g = this.goals.get(m.id)
      if (m.mode === 'frozen') {
        if (!g) this.set(m.id, this.deskGoal(m, 'type', now))
      } else if (m.mode === 'desk' || m.mode === 'ask') {
        this.set(m.id, this.deskGoal(m, m.mode === 'ask' ? 'ask' : 'type', now))
      } else if (m.mode === 'wait') {
        this.set(m.id, this.deskGoal(m, 'relax', now))
      } else if (m.mode === 'sleep') {
        if (g?.act === 'sleep') continue
        const sofa = this.pick(m, (s) => !!s.nap)
        this.set(m.id, sofa ? this.spotGoal(sofa, now, 'sleep') : this.deskGoal(m, 'sleep', now))
      } else {
        const until = this.until.get(m.id) ?? Infinity
        if (!g || (g.key.startsWith('desk:') && until === Infinity)) {
          // just became free: linger at the desk for a moment first (longer right after being read)
          const read = g?.key === 'desk:relax'
          this.set(
            m.id,
            this.deskGoal(m, read ? 'relax' : 'type', now),
            now + (read ? this.between(READ_MIN, READ_MAX) : this.between(1, 9)),
          )
        }
        else if (now >= until) this.next(m, free, now)
      }
    }
  }
  private pick(m: Member, ok: (s: Spot) => boolean) {
    const current = this.goals.get(m.id)?.spot?.id
    const near = this.world.islands.filter(
      (i) => Math.abs(i.index - m.desk.block) <= 1,
    )
    const pool = (near.length ? near : this.world.islands)
      .flatMap((i) => i.spots)
      .filter((s) => ok(s) && s.id !== current && !this.taken.has(s.id))
    // prefer the agent's own block, then neighbours
    const weighted = pool.flatMap((s) =>
      s.island === m.desk.block ? [s, s] : [s],
    )
    return weighted[Math.floor(this.rng() * weighted.length)]
  }
  private next(m: Member, free: Member[], now: number) {
    const span = () => now + this.between(BREAK_MIN, BREAK_MAX)
    if (this.rng() < 0.35) {
      const me = this.goals.get(m.id)!
      const partners = free.filter((o) => {
        if (o.id === m.id) return false
        const g = this.goals.get(o.id)
        return (
          g &&
          !g.partner &&
          !g.key.startsWith('desk:') &&
          (now >= (this.until.get(o.id) ?? 0) || now - g.since > 8)
        )
      })
      const other = partners[Math.floor(this.rng() * partners.length)]
      if (other) {
        const og = this.goals.get(other.id)!
        const place = this.meetingPoint((me.x + og.x) / 2, (me.z + og.z) / 2)
        if (place) {
          const until = span(),
            key = 'chat:' + [m.id, other.id].sort().join('+') + ':' + Math.round(now)
          const at = (x: number, face: number, lead: boolean, partner: string): Goal => ({
            key,
            x,
            z: place[1],
            face,
            pose: 'stand',
            act: 'chat',
            partner,
            lead,
            since: now,
          })
          this.set(m.id, at(place[0] - 0.48, Math.PI / 2, true, other.id), until)
          this.set(other.id, at(place[0] + 0.48, -Math.PI / 2, false, m.id), until)
          return
        }
      }
    }
    const s = this.pick(m, (s) => s.act !== 'sleep')
    if (s) return this.set(m.id, this.spotGoal(s, now), span())
    const place = this.meetingPoint(m.desk.x, Math.sign(m.desk.z) * (BAND - 0.8))
    if (place)
      return this.set(
        m.id,
        {
          key: 'wander:' + m.id + ':' + Math.round(now),
          x: place[0],
          z: place[1],
          face: this.rng() * Math.PI * 2,
          pose: 'stand',
          act: 'watch',
          since: now,
        },
        span(),
      )
    this.until.set(m.id, span())
  }
  // A clear patch of the band, close to (x, z), where two people fit side by side.
  meetingPoint(x: number, z: number): XZ | null {
    const [x0, , x1] = this.world.bounds
    for (let tries = 0; tries < 40; tries++) {
      const spread = 1 + tries * 0.35
      const px = Math.min(x1 - 1, Math.max(x0 + 1, x + (this.rng() - 0.5) * 2 * spread))
      const pz = Math.min(BAND - 0.5, Math.max(-BAND + 0.5, z + (this.rng() - 0.5) * 2 * spread))
      const clearHere = [-0.48, 0, 0.48].every(
        (dx) => this.nav.free(px + dx, pz) && this.nav.free(px + dx, pz + 0.3) && this.nav.free(px + dx, pz - 0.3),
      )
      if (clearHere && !this.crowded(px, pz)) return [px, pz]
    }
    return null
  }
  private crowded(x: number, z: number) {
    for (const g of this.goals.values())
      if (Math.hypot(g.x - x, g.z - z) < 1.3) return true
    return false
  }
}

// Waypoints from `from` to `goal`: empty when already on the spot (so changing
// activity at the same desk never makes the agent stand up and walk around its
// own chair), and skips `approach` when already closer along a clear line.
export function routeTo(
  nav: Nav,
  from: XZ,
  goal: Pick<Goal, 'x' | 'z' | 'approach'>,
): XZ[] {
  const target: XZ = [goal.x, goal.z]
  const toTarget = Math.hypot(target[0] - from[0], target[1] - from[1])
  if (toTarget < 0.08) return []
  const via = goal.approach
  if (via) {
    const vx = via[0] - target[0],
      vz = via[1] - target[1]
    const viaDist = Math.hypot(vx, vz)
    const sameSide = (from[0] - target[0]) * vx + (from[1] - target[1]) * vz > 0
    // Seat cells often touch an inflated desk edge, so check clearance toward `via` rather than `target`.
    if (toTarget < viaDist && sameSide && nav.clear(from, via)) return [target]
    return [...nav.path(from, via), target]
  }
  return nav.path(from, target)
}

// Stable per-agent jitter for animations.
export const seedOf = (id: string) => hash(id)
