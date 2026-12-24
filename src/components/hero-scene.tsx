import { useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending } from 'three'
import type { Group, Mesh } from 'three'

type PointerPosition = {
  x: number
  y: number
}

type HeroSceneProps = {
  pointer: RefObject<PointerPosition>
  reducedMotion: boolean
  isDark: boolean
}

function HeroScene({ pointer, reducedMotion, isDark }: HeroSceneProps) {
  const scene = useRef<Group>(null)
  const planet = useRef<Mesh>(null)
  const satellites = useRef<Group>(null)
  const particles = useMemo(() => {
    const positions = new Float32Array(360 * 3)
    let seed = 2463534242
    const nextRandom = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0
      return seed / 0x100000000
    }

    for (let index = 0; index < positions.length; index += 3) {
      positions[index] = (nextRandom() - 0.5) * 8
      positions[index + 1] = (nextRandom() - 0.5) * 5
      positions[index + 2] = (nextRandom() - 0.5) * 3
    }

    return positions
  }, [])

  useFrame(({ clock }, delta) => {
    if (!scene.current || reducedMotion) return

    const time = clock.elapsedTime
    const easing = Math.min(delta * 2, 1)
    const targetRotationX =
      pointer.current.y * 0.12 + Math.sin(time * 0.25) * 0.04
    const targetRotationY = time * 0.12 + pointer.current.x * 0.18

    scene.current.rotation.x +=
      (targetRotationX - scene.current.rotation.x) * easing
    scene.current.rotation.y +=
      (targetRotationY - scene.current.rotation.y) * easing
    scene.current.position.y = -0.55 + Math.sin(time * 0.5) * 0.08
    if (planet.current) planet.current.rotation.y += delta * 0.35
    if (satellites.current) satellites.current.rotation.y += delta * 0.24
  })

  const planetColor = isDark ? '#a5b4fc' : '#312e81'
  const planetEmissive = isDark ? '#6366f1' : '#1e1b4b'
  const satelliteColor = isDark ? '#a5f3fc' : '#155e75'
  const satelliteEmissive = isDark ? '#67e8f9' : '#164e63'
  const glowOpacity = isDark ? 0.2 : 0.1
  const orbitOpacity = isDark ? 0.66 : 0.76

  return (
    <>
      <ambientLight intensity={isDark ? 0.85 : 0.65} />
      <pointLight
        color={isDark ? '#c4b5fd' : '#6366f1'}
        intensity={isDark ? 12 : 8}
        position={[2, 2, 3]}
      />
      <pointLight
        color={isDark ? '#67e8f9' : '#0891b2'}
        intensity={isDark ? 9 : 6}
        position={[-2, -1, 2]}
      />

      <group ref={scene} position={[0.7, -0.55, 0]} scale={0.82}>
        <mesh scale={1.2}>
          <sphereGeometry args={[0.72, 40, 40]} />
          <meshBasicMaterial
            color={isDark ? '#a78bfa' : '#4f46e5'}
            transparent
            opacity={glowOpacity}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
        <mesh ref={planet}>
          <sphereGeometry args={[0.72, 40, 40]} />
          <meshStandardMaterial
            color={planetColor}
            emissive={planetEmissive}
            emissiveIntensity={isDark ? 0.95 : 0.42}
            metalness={0.55}
            roughness={0.3}
          />
        </mesh>

        <mesh rotation={[0.9, 0.3, 0.15]}>
          <torusGeometry args={[1.22, 0.009, 8, 160]} />
          <meshBasicMaterial color={planetColor} transparent opacity={orbitOpacity} />
        </mesh>
        <mesh rotation={[1.5, 0.6, 0.8]}>
          <torusGeometry args={[1.42, 0.006, 8, 160]} />
          <meshBasicMaterial
            color={satelliteColor}
            transparent
            opacity={isDark ? 0.5 : 0.65}
          />
        </mesh>
        <mesh rotation={[0.2, 1.1, 0.5]}>
          <torusGeometry args={[1.62, 0.004, 8, 160]} />
          <meshBasicMaterial
            color={isDark ? '#c4b5fd' : '#4338ca'}
            transparent
            opacity={isDark ? 0.42 : 0.55}
          />
        </mesh>

        <group ref={satellites}>
          <mesh position={[1.46, 0.38, 0.1]}>
            <sphereGeometry args={[0.19, 24, 24]} />
            <meshStandardMaterial
              color={satelliteColor}
              emissive={satelliteEmissive}
              emissiveIntensity={isDark ? 1.7 : 0.55}
              metalness={0.45}
              roughness={0.28}
            />
          </mesh>
          <mesh position={[-1.32, -0.5, 0.15]}>
            <sphereGeometry args={[0.11, 20, 20]} />
            <meshStandardMaterial
              color={planetColor}
              emissive={planetEmissive}
              emissiveIntensity={isDark ? 1.4 : 0.48}
              metalness={0.5}
              roughness={0.25}
            />
          </mesh>
        </group>

        <points>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              args={[particles, 3]}
            />
          </bufferGeometry>
          <pointsMaterial
            color={isDark ? '#ddd6fe' : '#3730a3'}
            size={0.018}
            sizeAttenuation
            transparent
            opacity={isDark ? 0.72 : 0.6}
          />
        </points>
      </group>
    </>
  )
}

export { HeroScene }
export type { PointerPosition }
