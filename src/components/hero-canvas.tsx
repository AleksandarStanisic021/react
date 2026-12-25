import { useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { HeroScene } from '@/components/hero-scene'
import type { PointerPosition } from '@/components/hero-scene'

type HeroCanvasProps = {
  pointer: { current: PointerPosition }
  scrollProgress: { current: number }
  isDark: boolean
}

function HeroCanvas({ pointer, scrollProgress, isDark }: HeroCanvasProps) {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

  useEffect(() => {
    const motionPreference = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    )
    const updateMotionPreference = () =>
      setPrefersReducedMotion(motionPreference.matches)

    motionPreference.addEventListener('change', updateMotionPreference)
    return () =>
      motionPreference.removeEventListener('change', updateMotionPreference)
  }, [])

  return (
    <Canvas
      aria-hidden="true"
      className="hero-scene-canvas"
      camera={{ position: [0, 0, 5.4], fov: 42 }}
      dpr={[1, 1.5]}
      frameloop={prefersReducedMotion ? 'demand' : 'always'}
      gl={{ alpha: true, antialias: false, powerPreference: 'low-power' }}
      tabIndex={-1}
    >
      <HeroScene
        pointer={pointer}
        scrollProgress={scrollProgress}
        reducedMotion={prefersReducedMotion}
        isDark={isDark}
      />
    </Canvas>
  )
}

export default HeroCanvas
