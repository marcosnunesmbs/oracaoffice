import { createContext, useContext, useEffect, useLayoutEffect, useMemo, type ReactNode, type RefObject } from 'react'
import type * as THREE from 'three'
import { OcclusionSystem } from './occlusion'

const OcclusionContext = createContext<OcclusionSystem | null>(null)

export function OcclusionProvider({ children }: { children: ReactNode }) {
  const system = useMemo(() => new OcclusionSystem(), [])
  useEffect(() => () => system.dispose(), [system])
  return <OcclusionContext.Provider value={system}>{children}</OcclusionContext.Provider>
}

export function useOcclusion() {
  return useContext(OcclusionContext)
}

export function useOccluder(ref: RefObject<THREE.Object3D | null>, deps: readonly unknown[] = []) {
  const system = useOcclusion()
  useLayoutEffect(() => {
    if (!system || !ref.current) return
    return system.register(ref.current)
  }, [system, ref, ...deps])
}
