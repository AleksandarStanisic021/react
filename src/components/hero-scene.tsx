import { useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'

type PointerPosition = {
  x: number
  y: number
}

type HeroSceneProps = {
  pointer: RefObject<PointerPosition>
  reducedMotion: boolean
}

function HeroScene({ pointer, reducedMotion }: HeroSceneProps) {
  const scene = useRef<Group>(null)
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
    scene.current.position.y = Math.sin(time * 0.5) * 0.08
  })

  return (
    <>
      <ambientLight intensity={0.7} />
      <pointLight color="#8b5cf6" intensity={18} position={[2, 2, 3]} />
      <pointLight color="#38bdf8" intensity={12} position={[-2, -1, 2]} />

      <group ref={scene}>
        <mesh>
          <icosahedronGeometry args={[0.9, 2]} />
          <meshStandardMaterial
            color="#4f46e5"
            emissive="#4338ca"
            emissiveIntensity={0.65}
            metalness={0.65}
            roughness={0.25}
            transparent
            opacity={0.34}
          />
        </mesh>
        <mesh scale={1.015}>
          <icosahedronGeometry args={[0.9, 2]} />
          <meshBasicMaterial
            color="#c4b5fd"
            transparent
            opacity={0.52}
            wireframe
          />
        </mesh>

        <mesh rotation={[0.9, 0.3, 0.15]}>
          <torusGeometry args={[1.22, 0.009, 8, 160]} />
          <meshBasicMaterial color="#a78bfa" transparent opacity={0.62} />
        </mesh>
        <mesh rotation={[1.5, 0.6, 0.8]}>
          <torusGeometry args={[1.42, 0.006, 8, 160]} />
          <meshBasicMaterial color="#67e8f9" transparent opacity={0.4} />
        </mesh>
        <mesh rotation={[0.2, 1.1, 0.5]}>
          <torusGeometry args={[1.62, 0.004, 8, 160]} />
          <meshBasicMaterial color="#818cf8" transparent opacity={0.32} />
        </mesh>

        <mesh position={[1.7, 0.85, 0.15]} rotation={[0.4, 0.3, 0.2]}>
          <octahedronGeometry args={[0.13]} />
          <meshStandardMaterial
            color="#c4b5fd"
            emissive="#8b5cf6"
            emissiveIntensity={1.4}
            metalness={0.5}
            roughness={0.2}
          />
        </mesh>
        <mesh position={[-1.65, -0.75, 0.3]} rotation={[0.2, 0.7, 0.4]}>
          <icosahedronGeometry args={[0.11, 0]} />
          <meshStandardMaterial
            color="#67e8f9"
            emissive="#06b6d4"
            emissiveIntensity={1.2}
            metalness={0.45}
            roughness={0.25}
          />
        </mesh>

        <points>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              args={[particles, 3]}
            />
          </bufferGeometry>
          <pointsMaterial
            color="#c4b5fd"
            size={0.018}
            sizeAttenuation
            transparent
            opacity={0.55}
          />
        </points>
      </group>
    </>
  )
}

export { HeroScene }
export type { PointerPosition }
