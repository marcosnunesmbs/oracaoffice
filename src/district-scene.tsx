import { useLayoutEffect, useRef } from 'react'
import { Color, CurvePath, InstancedMesh, LineCurve3, Object3D, QuadraticBezierCurve3, Vector3 } from 'three'
import type { Surface } from './district-layout'
import type { Rect } from './world'

const skylineColors = ['#656a71', '#827771', '#72676c', '#858074', '#5f6973'].map((color) => new Color(color))

export function DistrictSurfaces({
  items, color, y, buildings = false,
}: {
  items: Surface[]
  color: string
  y: number
  buildings?: boolean
}) {
  const ref = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current!
    const placement = new Object3D()
    if (!buildings) placement.rotation.x = -Math.PI / 2
    items.forEach(({ x, z, width, depth, height = 0 }, index) => {
      placement.position.set(x, y + height / 2, z)
      placement.scale.set(width, buildings ? height : depth, buildings ? depth : 1)
      placement.updateMatrix()
      mesh.setMatrixAt(index, placement.matrix)
      if (buildings) mesh.setColorAt(index, skylineColors[Math.abs(Math.round(x + z * 3)) % skylineColors.length])
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [items, y, buildings])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]}>
      {buildings ? <boxGeometry /> : <planeGeometry />}
      <meshStandardMaterial color={color} />
    </instancedMesh>
  )
}

export function loopRoute([left, north, right, south]: Rect) {
  const lane = 2.7
  const corners = [
    new Vector3(left + lane, 0, north + lane),
    new Vector3(right - lane, 0, north + lane),
    new Vector3(right - lane, 0, south - lane),
    new Vector3(left + lane, 0, south - lane),
  ]
  const path = new CurvePath<Vector3>()
  const round = corners.map((corner, i) => {
    const previous = corners[(i + corners.length - 1) % corners.length]
    const next = corners[(i + 1) % corners.length]
    return {
      in: corner.clone().add(previous.clone().sub(corner).setLength(3.5)),
      out: corner.clone().add(next.clone().sub(corner).setLength(3.5)),
    }
  })
  corners.forEach((corner, i) => {
    const previous = round[(i + round.length - 1) % round.length]
    path.add(new LineCurve3(previous.out, round[i].in))
    path.add(new QuadraticBezierCurve3(round[i].in, corner, round[i].out))
  })
  return path
}
