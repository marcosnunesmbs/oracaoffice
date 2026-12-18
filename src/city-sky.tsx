import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { BackSide, Color, DirectionalLight, Fog, HemisphereLight, Mesh, MathUtils, PointLight, Vector3 } from 'three'
import { skyAt, type CityTimeMode } from './sky-time'
import type { Point, Rect } from './world'

const vertexShader = `
  varying vec3 skyRay;
  void main() {
    skyRay = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const fragmentShader = `
  varying vec3 skyRay;
  uniform vec3 zenith, horizon, sun, moon;
  uniform float daylight, twilight, moonlight, phase;

  float noise(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    vec3 ray = normalize(skyRay);
    float height = max(0.0, ray.y);
    vec3 color = mix(horizon, zenith, pow(height, 0.6));
    float sunDot = dot(ray, sun);
    float moonDot = dot(ray, moon);
    float glow = pow(max(0.0, sunDot), 9.0) * max(daylight, twilight);
    color += vec3(0.24, 0.15, 0.07) * glow;
    color += vec3(0.55, 0.19, 0.05) * pow(max(0.0, sunDot), 4.0) * twilight * (1.0 - height);

    vec2 sky = vec2(atan(ray.z, ray.x) * 36.0, asin(clamp(ray.y, -1.0, 1.0)) * 72.0);
    float seed = noise(floor(sky));
    vec2 star = vec2(0.2 + 0.6 * seed, 0.2 + 0.6 * noise(floor(sky) + 13.0));
    float stars = step(0.94, seed) * (1.0 - smoothstep(0.018, 0.10, distance(fract(sky), star)));
    float nightStars = 1.0 - smoothstep(-0.23, -0.06, sun.y);
    color += vec3(0.70, 0.80, 1.0) * stars * nightStars * smoothstep(0.015, 0.21, height);

    float sunDisk = smoothstep(0.99972, 0.99981, sunDot) * step(-0.006, ray.y);
    vec3 sunColor = mix(vec3(1.0, 0.27, 0.035), vec3(1.0, 0.94, 0.68), smoothstep(0.0, 0.24, sun.y));
    color = mix(color, sunColor, sunDisk);

    vec3 moonRight = normalize(cross(vec3(0.0, 1.0, 0.0), moon));
    vec3 moonUp = cross(moon, moonRight);
    vec2 face = vec2(dot(ray, moonRight), dot(ray, moonUp)) / 0.026;
    float radius = length(face);
    float lunarDisk = (1.0 - smoothstep(0.94, 1.0, radius)) * step(0.0, moonDot);
    vec3 lunarNormal = vec3(face, sqrt(max(0.0, 1.0 - radius * radius)));
    float lit = smoothstep(-0.04, 0.04, dot(lunarNormal, vec3(sin(phase), 0.0, -cos(phase))));
    color += vec3(0.10, 0.14, 0.22) * pow(max(0.0, moonDot), 100.0) * moonlight;
    color = mix(color, mix(vec3(0.035, 0.055, 0.09), vec3(0.76, 0.86, 1.0), lit), lunarDisk * moonlight);

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`

const centers: [number, number, number][] = [
  [-135, 46, -166], [-101, 55, -196], [-66, 36, -157], [-34, 61, -195],
  [18, 53, -162], [56, 35, -180], [101, 56, -154], [149, 51, -192],
  [-163, 41, -45], [152, 40, -50], [-126, 42, 90], [113, 47, 110],
  [-35, 82, -112], [44, 105, -135],
]

export function HorizonClouds() {
  const { scene } = useGLTF('/kit/horizon-cloud.glb')
  const clouds = useMemo(() => centers.map(() => scene.clone()), [scene])
  return clouds.map((cloud, i) => (
    <primitive key={cloud.uuid} object={cloud} position={centers[i]} rotation-y={(i % 4) * Math.PI / 2} />
  ))
}

const blue = new Color('#4f97d0')
const pale = new Color('#c2dff0')
const nightBlue = new Color('#071027')
const nightHorizon = new Color('#293e65')
const peach = new Color('#f5a471')
const sunset = new Color('#566598')
const coolLight = new Color('#aec7ff')
const warmLight = new Color('#ffad69')
const whiteLight = new Color('#fff6df')

export function CitySky({ officeBounds, timeMode }: { officeBounds: Rect; timeMode: CityTimeMode }) {
  const sky = useRef<Mesh>(null)
  const fog = useRef<Fog>(null)
  const ambient = useRef<HemisphereLight>(null)
  const sunKey = useRef<DirectionalLight>(null)
  const moonKey = useRef<DirectionalLight>(null)
  const officeLights = useRef<(PointLight | null)[]>([])
  const lastSample = useRef({ second: -1, mode: timeMode })
  const [left, back, right, front] = officeBounds
  const lamps = useMemo(() => {
    const columns = Math.min(5, Math.max(1, Math.ceil((right - left) / 11)))
    const rows = Math.min(3, Math.max(1, Math.ceil((front - back) / 10)))
    const dx = (right - left) / columns
    const dz = (front - back) / rows
    const height = Math.max(4.2, Math.max(dx, dz) * 0.58)
    return Array.from({ length: columns * rows }, (_, i) => ({
      at: [left + (i % columns + 0.5) * dx, height, back + (Math.floor(i / columns) + 0.5) * dz] as Point,
      range: height * 2.55,
      intensity: height * height * 3.05,
    }))
  }, [left, back, right, front])
  const uniforms = useMemo(() => ({
    sun: { value: new Vector3() },
    moon: { value: new Vector3() },
    zenith: { value: new Color() },
    horizon: { value: new Color() },
    daylight: { value: 0 },
    twilight: { value: 0 },
    moonlight: { value: 0 },
    phase: { value: 0 },
  }), [])

  useFrame(({ camera }) => {
    sky.current?.position.copy(camera.position)
    const second = timeMode === 'clock' ? Math.floor(Date.now() / 1000) : 0
    if (second === lastSample.current.second && timeMode === lastSample.current.mode) return
    lastSample.current = { second, mode: timeMode }
    const { sun, moon, phase } = skyAt(new Date(second * 1000), timeMode)
    const day = MathUtils.smoothstep(sun[1], -0.10, 0.27)
    const dusk = MathUtils.smoothstep(sun[1], -0.15, -0.01) * (1 - MathUtils.smoothstep(sun[1], 0.02, 0.24))
    const moonlight = (1 - day) * MathUtils.smoothstep(moon[1], -0.025, 0.08)
    uniforms.sun.value.set(...sun)
    uniforms.moon.value.set(...moon)
    uniforms.zenith.value.copy(nightBlue).lerp(blue, day).lerp(sunset, dusk * 0.55)
    uniforms.horizon.value.copy(nightHorizon).lerp(pale, day).lerp(peach, dusk * 0.74)
    uniforms.daylight.value = day
    uniforms.twilight.value = dusk
    uniforms.moonlight.value = moonlight
    uniforms.phase.value = phase
    if (fog.current) fog.current.color.copy(uniforms.horizon.value)
    if (ambient.current) {
      ambient.current.color.copy(coolLight).lerp(whiteLight, day)
      ambient.current.intensity = 0.5 + day * 1.05
    }
    if (sunKey.current) {
      sunKey.current.position.set(...sun).multiplyScalar(45)
      sunKey.current.color.copy(warmLight).lerp(whiteLight, day)
      sunKey.current.intensity = day * 1.75
    }
    if (moonKey.current) {
      moonKey.current.position.set(...moon).multiplyScalar(45)
      moonKey.current.intensity = moonlight * (0.12 + 0.28 * (1 - Math.cos(phase)) / 2)
    }
    officeLights.current.forEach((light, i) => {
      if (light && lamps[i]) light.intensity = lamps[i].intensity * (1 - day * 0.8)
    })
  })

  return (
    <>
      <fog ref={fog} attach="fog" args={['#293e65', 105, 310]} />
      <hemisphereLight ref={ambient} args={['#aec7ff', '#686052', 0.55]} />
      <directionalLight ref={sunKey} position={[12, 18, -16]} intensity={0} />
      <directionalLight ref={moonKey} color="#aec7ff" position={[12, 18, -16]} intensity={0} />
      {lamps.map(({ at, range, intensity }, i) => (
        <pointLight
          key={i}
          ref={(light) => { officeLights.current[i] = light }}
          position={at}
          distance={range}
          color="#ffe6c4"
          intensity={intensity}
        />
      ))}
      <mesh ref={sky} frustumCulled={false} renderOrder={-10}>
        <sphereGeometry args={[490, 40, 24]} />
        <shaderMaterial args={[{ vertexShader, fragmentShader, uniforms }]} side={BackSide} depthWrite={false} toneMapped={false} />
      </mesh>
    </>
  )
}
