import { useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, Color, Vector2 } from 'three'
import type { BufferAttribute, Group, Mesh, ShaderMaterial } from 'three'

type FlightPath = {
  phase: number
  radiusX: number
  radiusY: number
  depth: number
  speed: number
  length: number
}

type AstronautPath = {
  id: number
  side: -1 | 1
  lane: number
  speed: number
  phase: number
  depth: number
  scale: number
  suitColor: string
}

const flightColors = ['#67e8f9', '#a3e635', '#fb923c', '#c4b5fd']
const cameraHalfFovTangent = Math.tan((42 * Math.PI) / 360)
const astronautPaths: AstronautPath[] = [
  { id: 0, side: -1, lane: 0.94, speed: 0.2, phase: 0, depth: 0.2, scale: 0.8, suitColor: '#fb7185' },
  { id: 1, side: 1, lane: 0.92, speed: 0.24, phase: 1.4, depth: -0.25, scale: 0.92, suitColor: '#38bdf8' },
  { id: 2, side: -1, lane: 1.02, speed: 0.18, phase: 2.5, depth: -0.7, scale: 0.72, suitColor: '#a3e635' },
  { id: 3, side: 1, lane: 0.88, speed: 0.27, phase: 3.2, depth: 0.15, scale: 0.86, suitColor: '#facc15' },
  { id: 4, side: -1, lane: 0.84, speed: 0.22, phase: 4.1, depth: -0.35, scale: 0.96, suitColor: '#c084fc' },
  { id: 5, side: 1, lane: 1.03, speed: 0.2, phase: 5.1, depth: -0.65, scale: 0.75, suitColor: '#34d399' },
  { id: 6, side: -1, lane: 0.9, speed: 0.16, phase: 5.8, depth: 0.1, scale: 0.84, suitColor: '#fb923c' },
  { id: 7, side: 1, lane: 1.02, speed: 0.19, phase: 0.8, depth: -0.95, scale: 0.68, suitColor: '#60a5fa' },
]

const oceanVertexShader = `
uniform float uTime;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec3 displacedPosition = position;
  displacedPosition.z += sin(position.x * 0.72 + uTime * 0.35) * 0.06;
  displacedPosition.z += cos(position.y * 0.9 - uTime * 0.27) * 0.045;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(displacedPosition, 1.0);
}
`

const oceanFragmentShader = `
uniform float uTime;
uniform float uDark;
uniform vec2 uResolution;
varying vec2 vUv;

void main() {
  vec2 point = vUv * vec2(uResolution.x / uResolution.y, 1.0);
  float swell = sin(
    point.y * 9.0 - point.x * 2.3
    + sin(point.x * 2.2 + uTime * 0.38) * 0.75
    - uTime * 0.48
  );
  float ripple = sin(
    point.y * 19.0 - point.x * 4.8
    + sin(point.x * 3.4 - uTime * 0.24) * 0.42
    + uTime * 0.62
  );
  float detail = sin(point.y * 31.0 - point.x * 8.0 + uTime * 0.9);
  float field = swell * 0.55 + ripple * 0.3 + detail * 0.15;
  float crest = smoothstep(0.15, 0.8, field);
  float foam = 1.0 - smoothstep(0.0, 0.12, abs(field - 0.65));
  float glint = pow(max(field, 0.0), 4.0);

  vec3 deepColor = mix(vec3(0.02, 0.34, 0.45), vec3(0.01, 0.08, 0.15), uDark);
  vec3 crestColor = mix(vec3(0.2, 0.78, 0.82), vec3(0.16, 0.8, 0.92), uDark);
  float highlight = clamp(crest * 0.5 + foam * 0.65 + glint * 0.28, 0.0, 1.0);
  vec3 color = mix(deepColor, crestColor, highlight);
  float alpha = mix(0.025, 0.08, uDark) + highlight * mix(0.16, 0.38, uDark);

  gl_FragColor = vec4(color, alpha);
}
`

function getFlightPosition(path: FlightPath, time: number) {
  const angle = path.phase + time * path.speed
  const x = Math.cos(angle) * path.radiusX
  const y = Math.sin(angle) * path.radiusY
  const tangentX = -Math.sin(angle) * path.radiusX
  const tangentY = Math.cos(angle) * path.radiusY
  const tangentLength = Math.hypot(tangentX, tangentY)

  return {
    head: [x, y, path.depth + Math.sin(angle * 2) * 0.12],
    tail: [
      x - (tangentX / tangentLength) * path.length,
      y - (tangentY / tangentLength) * path.length,
      path.depth + Math.sin(angle * 2) * 0.12,
    ],
  }
}

const glassVertexShader = `
varying vec3 vViewNormal;
varying vec3 vViewPosition;
varying vec3 vWorldDirection;
varying vec2 vUv;

void main() {
  vUv = uv;
  vViewNormal = normalize(normalMatrix * normal);
  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  vViewPosition = -viewPosition.xyz;
  vWorldDirection = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewPosition;
}
`

const glassFragmentShader = `
uniform vec3 uDeepColor;
uniform vec3 uLandColor;
uniform vec3 uRimColor;
uniform float uOpacity;
varying vec3 vViewNormal;
varying vec3 vViewPosition;
varying vec3 vWorldDirection;
varying vec2 vUv;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 p) {
  vec3 cell = floor(p);
  vec3 local = fract(p);
  local = local * local * (3.0 - 2.0 * local);
  return mix(
    mix(
      mix(hash(cell), hash(cell + vec3(1.0, 0.0, 0.0)), local.x),
      mix(hash(cell + vec3(0.0, 1.0, 0.0)), hash(cell + vec3(1.0, 1.0, 0.0)), local.x),
      local.y
    ),
    mix(
      mix(hash(cell + vec3(0.0, 0.0, 1.0)), hash(cell + vec3(1.0, 0.0, 1.0)), local.x),
      mix(hash(cell + vec3(0.0, 1.0, 1.0)), hash(cell + vec3(1.0, 1.0, 1.0)), local.x),
      local.y
    ),
    local.z
  );
}

float continents(vec3 p) {
  float value = 0.0;
  float amplitude = 0.55;
  for (int octave = 0; octave < 4; octave++) {
    value += noise(p) * amplitude;
    p = p * 2.03 + vec3(7.1, 11.7, 5.3);
    amplitude *= 0.5;
  }
  return value / 1.0;
}

void main() {
  vec3 normal = normalize(vViewNormal);
  vec3 viewDirection = normalize(vViewPosition);
  float facing = max(dot(normal, viewDirection), 0.0);
  float fresnel = pow(1.0 - facing, 3.0);

  float terrain = continents(normalize(vWorldDirection) * 3.0);
  float land = smoothstep(0.49, 0.55, terrain);
  float coast = 1.0 - smoothstep(0.012, 0.065, abs(terrain - 0.52));

  float latitude = 1.0 - smoothstep(0.008, 0.02, abs(fract(vUv.y * 16.0) - 0.5));
  float longitude = 1.0 - smoothstep(0.006, 0.016, abs(fract(vUv.x * 24.0) - 0.5));
  float grid = max(latitude, longitude) * 0.18;

  vec3 lightDirection = normalize(vec3(-0.6, 0.8, 1.0));
  float highlight = pow(
    max(dot(reflect(-lightDirection, normal), viewDirection), 0.0),
    72.0
  );

  vec3 color = mix(uDeepColor, uLandColor, land);
  color += uLandColor * coast * 0.28;
  color += uRimColor * (fresnel * 1.2 + grid);
  color += vec3(1.0) * highlight * 0.8;

  float alpha = clamp(uOpacity + fresnel * 0.58 + grid * 0.3, 0.0, 0.92);
  gl_FragColor = vec4(color, alpha);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}
`

type PointerPosition = {
  x: number
  y: number
}

type GlassSurfaceProps = {
  isDark: boolean
  palette: 'ocean' | 'ember'
  reducedMotion: boolean
}

type HeroSceneProps = {
  pointer: RefObject<PointerPosition>
  scrollProgress: RefObject<number>
  reducedMotion: boolean
  isDark: boolean
}

function OceanWaves({
  isDark,
  reducedMotion,
}: {
  isDark: boolean
  reducedMotion: boolean
}) {
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uDark: { value: isDark ? 1 : 0 },
      uResolution: { value: new Vector2(1, 1) },
    }),
    [isDark],
  )
  const material = useRef<ShaderMaterial>(null)

  useFrame(({ clock, size }) => {
    if (!material.current) return

    if (!reducedMotion) {
      material.current.uniforms.uTime.value = clock.elapsedTime
    }
    material.current.uniforms.uResolution.value.set(size.width, size.height)
  })

  return (
    <mesh position={[0, 0, -4.5]} renderOrder={-10}>
      <planeGeometry args={[40, 30, 96, 64]} />
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={oceanVertexShader}
        fragmentShader={oceanFragmentShader}
        transparent
        depthWrite={false}
      />
    </mesh>
  )
}

function FlyingRocket({
  side,
  lane,
  speed,
  offset,
  bodyColor,
  pointer,
  reducedMotion,
}: {
  side: -1 | 1
  lane: number
  speed: number
  offset: number
  bodyColor: string
  pointer: RefObject<PointerPosition>
  reducedMotion: boolean
}) {
  const rocket = useRef<Group>(null)
  const rocketBody = useRef<Group>(null)
  const flame = useRef<Mesh>(null)

  useFrame(({ clock, size }) => {
    if (!rocket.current) return

    const time = reducedMotion ? 0 : clock.elapsedTime
    const halfWidth = (size.width / size.height) * 4.1 * 0.5
    const pointerX = reducedMotion ? 0 : pointer.current.x
    const pointerY = reducedMotion ? 0 : pointer.current.y
    const drift = time * (0.36 + speed * 0.4) + offset
    const baseX = side * halfWidth * lane + Math.sin(drift) * 0.08
    const baseY = -2.6 + ((time * speed + offset) % 5.2)
    const mouseHalfHeight = cameraHalfFovTangent * (5.4 + 1.7)
    const mouseX =
      pointer.current.x * mouseHalfHeight * (size.width / size.height)
    const mouseY = pointer.current.y * mouseHalfHeight
    const attraction = reducedMotion ? 0 : 0.24

    rocket.current.position.set(
      baseX + (mouseX - baseX) * attraction,
      baseY + (mouseY - baseY) * attraction,
      -1.7,
    )
    rocket.current.rotation.set(
      pointerY * 0.08,
      pointerX * 0.08,
      -side * 0.12 + Math.sin(drift) * 0.1,
    )
    if (rocketBody.current) {
      rocketBody.current.rotation.set(
        Math.sin(time * (0.42 + speed) + offset) * 0.28,
        time * (0.7 + speed * 0.6) + offset,
        Math.sin(time * (0.68 + speed) + offset * 1.1) * 0.32,
      )
    }
    if (flame.current && !reducedMotion) {
      flame.current.scale.y = 0.75 + Math.sin(time * 18 + offset) * 0.18
    }
  })

  return (
    <group ref={rocket}>
      <group ref={rocketBody}>
        <mesh position={[0, 0, 0]}>
          <cylinderGeometry args={[0.025, 0.032, 0.14, 8]} />
          <meshStandardMaterial color={bodyColor} metalness={0.45} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.1, 0]}>
          <coneGeometry args={[0.032, 0.06, 8]} />
          <meshStandardMaterial color="#fb7185" metalness={0.25} roughness={0.3} />
        </mesh>
        <mesh position={[-0.025, -0.055, 0]} rotation={[0, 0, Math.PI / 2]}>
          <coneGeometry args={[0.02, 0.05, 4]} />
          <meshStandardMaterial color="#38bdf8" metalness={0.35} roughness={0.3} />
        </mesh>
        <mesh position={[0.025, -0.055, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[0.02, 0.05, 4]} />
          <meshStandardMaterial color="#38bdf8" metalness={0.35} roughness={0.3} />
        </mesh>
        <mesh ref={flame} position={[0, -0.14, 0]}>
          <coneGeometry args={[0.02, 0.1, 8]} />
          <meshBasicMaterial color="#facc15" />
        </mesh>
        <mesh position={[0, -0.23, -0.01]}>
          <coneGeometry args={[0.014, 0.16, 8]} />
          <meshBasicMaterial color="#fb923c" transparent opacity={0.48} />
        </mesh>
      </group>
    </group>
  )
}

function Astronaut({
  path,
  pointer,
  reducedMotion,
}: {
  path: AstronautPath
  pointer: RefObject<PointerPosition>
  reducedMotion: boolean
}) {
  const astronaut = useRef<Group>(null)
  const astronautBody = useRef<Group>(null)

  useFrame(({ clock, size }) => {
    if (!astronaut.current) return

    const time = reducedMotion ? 0 : clock.elapsedTime
    const halfViewportWidth = (size.width / size.height) * 4.1 * 0.5
    const pointerX = reducedMotion ? 0 : pointer.current.x
    const pointerY = reducedMotion ? 0 : pointer.current.y
    const drift = time * path.speed + path.phase
    const sway = time * (path.speed * 1.37 + 0.11) + path.phase * 1.7
    const depth =
      path.depth + Math.sin(time * (path.speed * 0.61 + 0.17) + path.phase) * 0.12
    const baseX =
      path.side * halfViewportWidth * path.lane +
      Math.cos(drift) * 0.12 +
      Math.sin(sway) * 0.08
    const baseY =
      Math.sin(drift) * 1.9 +
      Math.cos(time * (path.speed * 0.83 + 0.13) + path.phase * 1.3) * 0.32
    const mouseHalfHeight = cameraHalfFovTangent * (5.4 - depth)
    const mouseX =
      pointer.current.x * mouseHalfHeight * (size.width / size.height)
    const mouseY = pointer.current.y * mouseHalfHeight
    const attraction = reducedMotion ? 0 : 0.2 + (path.id % 4) * 0.05

    astronaut.current.position.set(
      baseX + (mouseX - baseX) * attraction,
      baseY + (mouseY - baseY) * attraction,
      depth,
    )
    astronaut.current.rotation.set(Math.sin(drift) * 0.08, 0, Math.cos(sway) * 0.08)
    if (astronautBody.current) {
      astronautBody.current.rotation.set(
      Math.sin(time * (path.speed * 2.7 + 0.37) + path.phase) * 0.48 +
        pointerY * 0.14,
      time * (path.speed * 1.2 + 0.12) + path.phase + pointerX * 0.2,
      Math.sin(time * (path.speed * 2.1 + 0.25) + path.phase * 1.4) * 0.58 +
        pointerX * 0.18,
      )
    }
    astronaut.current.scale.setScalar(path.scale)
  })

  return (
    <group ref={astronaut}>
      <group ref={astronautBody}>
        <mesh position={[0, 0.15, 0]}>
          <sphereGeometry args={[0.072, 16, 12]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.18} roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.15, 0.052]} scale={[0.78, 0.65, 0.36]}>
          <sphereGeometry args={[0.058, 16, 12]} />
          <meshStandardMaterial color="#172554" metalness={0.55} roughness={0.16} />
        </mesh>
        <mesh position={[0.012, 0.17, 0.068]} scale={[0.2, 0.13, 0.05]}>
          <sphereGeometry args={[0.03, 8, 8]} />
          <meshStandardMaterial color="#bae6fd" metalness={0.15} roughness={0.2} />
        </mesh>
        <mesh position={[0, -0.015, 0]}>
          <capsuleGeometry args={[0.046, 0.1, 4, 8]} />
          <meshStandardMaterial
            color={path.suitColor}
            metalness={0.22}
            roughness={0.38}
          />
        </mesh>
        <mesh position={[0, -0.005, -0.055]}>
          <boxGeometry args={[0.07, 0.11, 0.05]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.4} roughness={0.32} />
        </mesh>
        <mesh position={[0, -0.005, 0.045]}>
          <boxGeometry args={[0.028, 0.03, 0.012]} />
          <meshStandardMaterial color="#fef08a" metalness={0.15} roughness={0.28} />
        </mesh>
        <mesh position={[-0.06, 0.015, 0]} rotation={[0, 0, -0.55]}>
          <capsuleGeometry args={[0.017, 0.075, 4, 6]} />
          <meshStandardMaterial
            color={path.suitColor}
            metalness={0.22}
            roughness={0.38}
          />
        </mesh>
        <mesh position={[0.06, 0.015, 0]} rotation={[0, 0, 0.55]}>
          <capsuleGeometry args={[0.017, 0.075, 4, 6]} />
          <meshStandardMaterial
            color={path.suitColor}
            metalness={0.22}
            roughness={0.38}
          />
        </mesh>
        <mesh position={[-0.028, -0.105, 0]}>
          <capsuleGeometry args={[0.018, 0.065, 4, 6]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.2} roughness={0.32} />
        </mesh>
        <mesh position={[0.028, -0.105, 0]}>
          <capsuleGeometry args={[0.018, 0.065, 4, 6]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.2} roughness={0.32} />
        </mesh>
        <mesh position={[-0.028, -0.15, 0.012]}>
          <boxGeometry args={[0.045, 0.025, 0.06]} />
          <meshStandardMaterial
            color={path.suitColor}
            metalness={0.22}
            roughness={0.38}
          />
        </mesh>
        <mesh position={[0.028, -0.15, 0.012]}>
          <boxGeometry args={[0.045, 0.025, 0.06]} />
          <meshStandardMaterial
            color={path.suitColor}
            metalness={0.22}
            roughness={0.38}
          />
        </mesh>
      </group>
    </group>
  )
}

function FlightEffects({ reducedMotion }: { reducedMotion: boolean }) {
  const paths = useMemo(
    () =>
      Array.from({ length: 8 }, (_, index) => ({
        phase: (index / 8) * Math.PI * 2,
        radiusX: 1.05 + (index % 3) * 0.34,
        radiusY: 0.68 + (index % 4) * 0.17,
        depth: ((index % 3) - 1) * 0.38,
        speed: 0.48 + (index % 4) * 0.13,
        length: 0.16 + (index % 3) * 0.06,
      })),
    [],
  )
  const trailPositions = useMemo(() => {
    const positions = new Float32Array(paths.length * 6)
    paths.forEach((path, index) => {
      const { head, tail } = getFlightPosition(path, 0)
      positions.set(head, index * 6)
      positions.set(tail, index * 6 + 3)
    })
    return positions
  }, [paths])
  const headPositions = useMemo(() => {
    const positions = new Float32Array(paths.length * 3)
    paths.forEach((path, index) => {
      positions.set(getFlightPosition(path, 0).head, index * 3)
    })
    return positions
  }, [paths])
  const trailAttribute = useRef<BufferAttribute>(null)
  const headAttribute = useRef<BufferAttribute>(null)

  useFrame(({ clock }) => {
    if (reducedMotion) return

    const time = clock.elapsedTime
    paths.forEach((path, index) => {
      const { head, tail } = getFlightPosition(path, time)
      trailPositions.set(head, index * 6)
      trailPositions.set(tail, index * 6 + 3)
      headPositions.set(head, index * 3)
    })
    if (trailAttribute.current) trailAttribute.current.needsUpdate = true
    if (headAttribute.current) headAttribute.current.needsUpdate = true
  })

  const colors = useMemo(() => {
    const values = new Float32Array(paths.length * 6)
    paths.forEach((_, index) => {
      const color = new Color(flightColors[index % flightColors.length])
      color.toArray(values, index * 6)
      color.toArray(values, index * 6 + 3)
    })
    return values
  }, [paths])
  const headColors = useMemo(() => {
    const values = new Float32Array(paths.length * 3)
    paths.forEach((_, index) => {
      new Color(flightColors[index % flightColors.length]).toArray(values, index * 3)
    })
    return values
  }, [paths])

  return (
    <>
      <lineSegments>
        <bufferGeometry>
          <bufferAttribute
            ref={trailAttribute}
            attach="attributes-position"
            args={[trailPositions, 3]}
          />
          <bufferAttribute
            attach="attributes-color"
            args={[colors, 3]}
          />
        </bufferGeometry>
        <lineBasicMaterial
          vertexColors
          transparent
          opacity={0.72}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </lineSegments>
      <points>
        <bufferGeometry>
          <bufferAttribute
            ref={headAttribute}
            attach="attributes-position"
            args={[headPositions, 3]}
          />
          <bufferAttribute
            attach="attributes-color"
            args={[headColors, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          vertexColors
          size={0.055}
          sizeAttenuation
          transparent
          opacity={0.9}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </points>
    </>
  )
}

function GlassSurface({
  isDark,
  palette,
  reducedMotion,
}: GlassSurfaceProps) {
  const uniforms = useMemo(
    () => ({
      uDeepColor: {
        value: new Color(
          palette === 'ocean'
            ? isDark
              ? '#0284c7'
              : '#003b6f'
            : isDark
              ? '#c2410c'
              : '#7c2d12',
        ),
      },
      uLandColor: {
        value: new Color(
          palette === 'ocean'
            ? isDark
              ? '#4ade80'
              : '#006b35'
            : isDark
              ? '#fed7aa'
              : '#f97316',
        ),
      },
      uRimColor: {
        value: new Color(
          palette === 'ocean'
            ? isDark
              ? '#7dd3fc'
              : '#0369a1'
            : isDark
              ? '#fb923c'
              : '#c2410c',
        ),
      },
      uOpacity: {
        value: palette === 'ocean'
          ? isDark ? 0.5 : 0.78
          : isDark ? 0.78 : 0.88,
      },
    }),
    [isDark, palette],
  )
  const material = useRef<ShaderMaterial>(null)

  useFrame(({ clock }) => {
    if (!material.current || reducedMotion) return

    const time = clock.elapsedTime * 0.28 + (palette === 'ocean' ? 0 : 1.7)
    const hueShift = Math.sin(time) * 0.075
    const ocean = palette === 'ocean'
    const values = material.current.uniforms

    values.uDeepColor.value.setHSL(
      (ocean ? 0.56 : 0.02) + hueShift,
      ocean ? 0.82 : 0.78,
      isDark ? 0.3 : 0.29,
    )
    values.uLandColor.value.setHSL(
      (ocean ? 0.34 : 0.1) + hueShift * 0.7,
      ocean ? 0.72 : 0.82,
      isDark ? 0.58 : 0.48,
    )
    values.uRimColor.value.setHSL(
      (ocean ? 0.53 : 0.04) + hueShift,
      0.84,
      isDark ? 0.68 : 0.48,
    )
  })

  return (
    <shaderMaterial
      ref={material}
      uniforms={uniforms}
      vertexShader={glassVertexShader}
      fragmentShader={glassFragmentShader}
      transparent
      depthWrite={false}
    />
  )
}

function HeroScene({
  pointer,
  scrollProgress,
  reducedMotion,
  isDark,
}: HeroSceneProps) {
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

  useFrame(({ clock, size }, delta) => {
    if (!scene.current || reducedMotion) return

    const time = clock.elapsedTime
    const easing = Math.min(delta * 2, 1)
    const halfViewportWidth = (size.width / size.height) * 4.1 * 0.5
    const targetRotationX =
      pointer.current.y * 0.12 +
      Math.sin(time * 0.25) * 0.04 +
      scrollProgress.current * 0.08
    const targetRotationY =
      time * 0.12 +
      pointer.current.x * 0.18 +
      scrollProgress.current * 0.35
    const targetPositionX =
      1 +
      scrollProgress.current * Math.max(0, halfViewportWidth * 0.72 - 1)
    const targetPositionY =
      -0.55 - scrollProgress.current * 0.42 + Math.sin(time * 0.5) * 0.08

    scene.current.rotation.x +=
      (targetRotationX - scene.current.rotation.x) * easing
    scene.current.rotation.y +=
      (targetRotationY - scene.current.rotation.y) * easing
    scene.current.position.x +=
      (targetPositionX - scene.current.position.x) * easing
    scene.current.position.y +=
      (targetPositionY - scene.current.position.y) * easing
    if (planet.current) planet.current.rotation.y += delta * 0.35
    if (satellites.current) satellites.current.rotation.y += delta * 0.24
  })

  const planetColor = isDark ? '#7dd3fc' : '#0369a1'
  const satelliteColor = isDark ? '#fb923c' : '#c2410c'
  const glowOpacity = isDark ? 0.24 : 0.04
  const orbitOpacity = isDark ? 0.66 : 0.76

  return (
    <>
      <OceanWaves isDark={isDark} reducedMotion={reducedMotion} />
      <FlyingRocket
        side={-1}
        lane={0.7}
        speed={0.42}
        offset={0.45}
        bodyColor="#bae6fd"
        pointer={pointer}
        reducedMotion={reducedMotion}
      />
      <FlyingRocket
        side={1}
        lane={0.76}
        speed={0.36}
        offset={2.55}
        bodyColor="#ddd6fe"
        pointer={pointer}
        reducedMotion={reducedMotion}
      />
      <FlyingRocket
        side={1}
        lane={0.9}
        speed={0.48}
        offset={4.45}
        bodyColor="#a7f3d0"
        pointer={pointer}
        reducedMotion={reducedMotion}
      />
      {astronautPaths.map((path) => (
        <Astronaut
          key={path.id}
          path={path}
          pointer={pointer}
          reducedMotion={reducedMotion}
        />
      ))}
      <ambientLight intensity={isDark ? 0.85 : 0.65} />
      <pointLight
        color={isDark ? '#7dd3fc' : '#0369a1'}
        intensity={isDark ? 12 : 8}
        position={[2, 2, 3]}
      />
      <pointLight
        color={isDark ? '#fb923c' : '#c2410c'}
        intensity={isDark ? 9 : 6}
        position={[-2, -1, 2]}
      />

      <group ref={scene} position={[1, -0.55, 0]} scale={0.82}>
        <FlightEffects reducedMotion={reducedMotion} />
        <mesh scale={1.2}>
          <sphereGeometry args={[0.72, 40, 40]} />
          <meshBasicMaterial
            color={isDark ? '#7dd3fc' : '#0369a1'}
            transparent
            opacity={glowOpacity}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
        <mesh ref={planet}>
          <sphereGeometry args={[0.72, 40, 40]} />
          <GlassSurface
            palette="ocean"
            isDark={isDark}
            reducedMotion={reducedMotion}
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
            color={isDark ? '#4ade80' : '#15803d'}
            transparent
            opacity={isDark ? 0.42 : 0.55}
          />
        </mesh>

        <group ref={satellites}>
          <mesh position={[1.46, 0.38, 0.1]}>
            <sphereGeometry args={[0.19, 24, 24]} />
            <GlassSurface
              palette="ember"
              isDark={isDark}
              reducedMotion={reducedMotion}
            />
          </mesh>
          <mesh position={[-0.24, 0.12, -0.45]}>
            <sphereGeometry args={[0.11, 20, 20]} />
            <GlassSurface
              palette="ember"
              isDark={isDark}
              reducedMotion={reducedMotion}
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
            color={isDark ? '#4ade80' : '#0369a1'}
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
