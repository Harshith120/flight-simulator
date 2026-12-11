import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js'
import { VRButton } from 'three/addons/webxr/VRButton.js'
import { getSceneRunwayLength } from './simulation/airports'
import type { Airport, FlightState, RouteWaypoint, TrafficAircraft, Weather } from './simulation/types'

export type CameraMode = 'chase' | 'tower' | 'top' | 'runway'

type FlightSceneProps = {
  airport: Airport
  cameraMode: CameraMode
  flightState: FlightState
  resetCount: number
  route: RouteWaypoint[]
  traffic: TrafficAircraft[]
  weather: Weather
  timeOfDay: number
}

function box(
  scene: THREE.Object3D,
  size: [number, number, number],
  position: [number, number, number],
  material: THREE.Material,
  rotationY = 0,
) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material)
  mesh.position.set(...position)
  mesh.rotation.y = rotationY
  mesh.castShadow = true
  mesh.receiveShadow = true
  scene.add(mesh)
  return mesh
}

function createAirport(scene: THREE.Scene, airport: Airport) {
  const palette = airport.terrain === 'desert'
    ? { grass: 0x897754, earth: 0x6d5e43, mountain: 0x927856 }
    : airport.terrain === 'alpine'
      ? { grass: 0x536e59, earth: 0x586250, mountain: 0x778478 }
      : { grass: 0x426b5c, earth: 0x35584d, mountain: 0x66796f }
  const material = {
    grass: new THREE.MeshStandardMaterial({ color: palette.grass, roughness: 1 }),
    earth: new THREE.MeshStandardMaterial({ color: palette.earth, roughness: 1 }),
    runway: new THREE.MeshStandardMaterial({ color: 0x343b42, roughness: 0.96 }),
    shoulder: new THREE.MeshStandardMaterial({ color: 0x777a72, roughness: 1 }),
    marking: new THREE.MeshStandardMaterial({ color: 0xe7e5d7, roughness: 0.8 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xe9b84f, roughness: 0.8 }),
    building: new THREE.MeshStandardMaterial({ color: 0xb9c2c2, roughness: 0.9 }),
    roof: new THREE.MeshStandardMaterial({ color: 0x576871, roughness: 0.9 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x447078, roughness: 0.45, metalness: 0.12 }),
    tree: new THREE.MeshStandardMaterial({ color: airport.terrain === 'alpine' ? 0x294638 : 0x294c43, roughness: 1 }),
    treeLight: new THREE.MeshStandardMaterial({ color: 0x416456, roughness: 1 }),
    white: new THREE.MeshStandardMaterial({ color: 0xe7ebdf, roughness: 0.85 }),
  }
  const runwayLength = getSceneRunwayLength(airport)
  const runwayCenterZ = 0
  const world = new THREE.Group()
  world.name = 'airport-world'
  scene.add(world)

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), material.grass)
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.08
  ground.receiveShadow = true
  world.add(ground)

  box(world, [57, 0.18, runwayLength + 20], [0, -0.01, runwayCenterZ], material.shoulder)
  box(world, [44, 0.14, runwayLength], [0, 0.06, runwayCenterZ], material.runway)
  box(world, [18, 0.05, 186], [60, 0.02, 10], material.shoulder, 0.02)
  box(world, [14, 0.06, 182], [60, 0.06, 10], material.runway, 0.02)

  const stripeCount = Math.floor(runwayLength / 30)
  for (let index = 0; index < stripeCount; index += 1) {
    const z = -runwayLength / 2 + 20 + index * 30
    box(world, [0.55, 0.025, 15], [0, 0.145, z], material.marking)
  }
  for (const end of [-1, 1]) {
    const z = end * (runwayLength / 2 - 7)
    for (let index = 0; index < 12; index += 1) {
      box(world, [1.35, 0.03, 12], [-16.5 + index * 3, 0.15, z], material.marking)
    }
    box(world, [14, 0.03, 1.2], [0, 0.15, z - end * 15], material.marking)
  }

  for (let index = 0; index < 7; index += 1) {
    box(world, [0.5, 0.025, 10], [60, 0.12, -65 + index * 24], material.yellow)
  }

  for (const side of [-1, 1]) {
    for (let index = 0; index < 24; index += 1) {
      const z = -runwayLength / 2 + index * (runwayLength / 23)
      const light = new THREE.Mesh(
        new THREE.SphereGeometry(0.38, 8, 6),
        new THREE.MeshBasicMaterial({ color: index % 4 === 0 ? 0xf6d387 : 0xb6c4bb }),
      )
      light.position.set(side * 24, 0.42, z)
      world.add(light)
    }
  }

  const hangar = (x: number, z: number, width: number, depth: number) => {
    box(world, [width, 12, depth], [x, 6, z], material.building)
    box(world, [width + 2, 1.2, depth + 2], [x, 12.2, z], material.roof)
    box(world, [width * 0.58, 8, 0.35], [x, 4.2, z - depth / 2 - 0.2], material.glass)
    box(world, [width * 0.08, 12.2, depth + 2.2], [x - width / 2, 6.1, z], material.roof)
  }
  hangar(-104, -186, 46, 34)
  hangar(-53, -184, 36, 30)
  hangar(111, -170, 52, 38)
  box(world, [42, 9, 22], [-98, 4.5, -116], material.building)
  box(world, [44, 1, 24], [-98, 9.5, -116], material.roof)
  box(world, [35, 3.6, 0.35], [-98, 5.2, -127.2], material.glass)

  box(world, [8, 2, 8], [-76, 1, -92], material.roof)
  box(world, [5, 20, 5], [-76, 12, -92], material.building)
  box(world, [7, 1, 7], [-76, 22.5, -92], material.glass)
  box(world, [9, 1.3, 9], [-76, 23.7, -92], material.roof)
  box(world, [8, 0.7, 8], [-76, 24.7, -92], material.white)

  const terrainMaterial = new THREE.MeshStandardMaterial({ color: palette.mountain, roughness: 1 })
  for (let index = 0; index < 22; index += 1) {
    const angle = index / 22 * Math.PI * 2
    const radius = 530 + (index % 4) * 55
    const height = airport.terrain === 'alpine' ? 140 + (index % 5) * 34 : airport.terrain === 'desert' ? 75 + (index % 5) * 22 : 42 + (index % 4) * 15
    const radiusBase = airport.terrain === 'desert' ? 105 + (index % 3) * 25 : 180 + (index % 4) * 35
    const hill = new THREE.Mesh(
      new THREE.ConeGeometry(radiusBase, height, airport.terrain === 'desert' ? 5 : 8),
      terrainMaterial,
    )
    hill.position.set(Math.sin(angle) * radius, height / 2 - 1, Math.cos(angle) * radius)
    hill.castShadow = true
    world.add(hill)
  }

  const treeCount = airport.terrain === 'desert' ? 28 : 110
  for (let index = 0; index < treeCount; index += 1) {
    const angle = index * 2.399
    const radius = 100 + (index % 14) * 18
    const height = airport.terrain === 'desert' ? 2 + (index % 3) : 5 + ((index * 13) % 9)
    const tree = new THREE.Mesh(
      new THREE.ConeGeometry(airport.terrain === 'desert' ? 1.8 : 2.4 + (index % 3) * 0.45, height, 6),
      index % 2 === 0 ? material.tree : material.treeLight,
    )
    tree.position.set(Math.sin(angle) * radius, height / 2 - 0.15, Math.cos(angle) * radius)
    tree.castShadow = true
    world.add(tree)
  }

  return runwayLength
}

function createAircraft(scene: THREE.Scene) {
  const paint = new THREE.MeshStandardMaterial({ color: 0xdde5e1, metalness: 0.22, roughness: 0.42 })
  const accent = new THREE.MeshStandardMaterial({ color: 0xc36a4e, metalness: 0.12, roughness: 0.46 })
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x5ca0a6,
    metalness: 0.08,
    roughness: 0.16,
    transmission: 0.16,
    transparent: true,
    opacity: 0.9,
  })
  const rubber = new THREE.MeshStandardMaterial({ color: 0x202426, roughness: 0.9 })
  const metal = new THREE.MeshStandardMaterial({ color: 0x8c9694, metalness: 0.68, roughness: 0.35 })
  const aircraft = new THREE.Group()
  aircraft.name = 'fallback-aircraft'

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.72, 7.8, 12), paint)
  fuselage.rotation.x = Math.PI / 2
  fuselage.position.y = 1.55
  aircraft.add(fuselage)
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.68, 2.1, 12), accent)
  nose.rotation.x = -Math.PI / 2
  nose.position.set(0, 1.55, -4.85)
  aircraft.add(nose)
  const tailCone = new THREE.Mesh(new THREE.ConeGeometry(0.47, 1.8, 12), paint)
  tailCone.rotation.x = Math.PI / 2
  tailCone.position.set(0, 1.55, 4.65)
  aircraft.add(tailCone)

  const wingShape = new THREE.Shape()
  wingShape.moveTo(-7.8, -0.55)
  wingShape.lineTo(-7.15, 0.25)
  wingShape.lineTo(-3.1, 1.2)
  wingShape.lineTo(3.1, 1.2)
  wingShape.lineTo(7.15, 0.25)
  wingShape.lineTo(7.8, -0.55)
  wingShape.lineTo(2.1, -0.95)
  wingShape.lineTo(-2.1, -0.95)
  wingShape.closePath()
  const wing = new THREE.Mesh(new THREE.ShapeGeometry(wingShape), paint)
  wing.rotation.x = -Math.PI / 2
  wing.position.y = 1.55
  aircraft.add(wing)
  const tailWing = new THREE.Mesh(new THREE.ShapeGeometry(wingShape), paint)
  tailWing.rotation.x = -Math.PI / 2
  tailWing.position.set(0, 1.7, 4.25)
  tailWing.scale.set(0.33, 0.48, 1)
  aircraft.add(tailWing)

  const finShape = new THREE.Shape()
  finShape.moveTo(-0.15, 0)
  finShape.lineTo(0.15, 0)
  finShape.lineTo(0.95, 2.25)
  finShape.lineTo(-0.75, 2.25)
  finShape.closePath()
  const fin = new THREE.Mesh(new THREE.ShapeGeometry(finShape), accent)
  fin.position.set(0, 1.5, 4.1)
  aircraft.add(fin)
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), glass)
  canopy.scale.set(0.68, 0.39, 1.05)
  canopy.position.set(0, 2.02, -0.95)
  aircraft.add(canopy)

  const wheel = (x: number, z: number) => {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.72, 8), metal)
    strut.position.set(x, 0.62, z)
    strut.name = 'landing-gear-strut'
    aircraft.add(strut)
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.22, 14), rubber)
    tire.rotation.z = Math.PI / 2
    tire.position.set(x, 0.34, z)
    tire.name = 'landing-gear-tire'
    aircraft.add(tire)
  }
  wheel(-1.04, 1.62)
  wheel(1.04, 1.62)
  wheel(0, -3.72)
  const propeller = new THREE.Group()
  propeller.name = 'propeller-pivot'
  propeller.position.set(0, 1.55, -5.95)
  propeller.userData.animatePropeller = true
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), metal)
  propeller.add(hub)
  for (let index = 0; index < 2; index += 1) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.2, 0.13), accent)
    blade.rotation.z = index * Math.PI
    blade.position.y = 1.03
    propeller.add(blade)
  }
  aircraft.add(propeller)

  aircraft.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true
      object.receiveShadow = true
    }
  })
  scene.add(aircraft)
  return aircraft
}

function createTrafficAircraft() {
  const group = new THREE.Group()
  const material = new THREE.MeshStandardMaterial({ color: 0xc17b4e, roughness: 0.62 })
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 5.2, 8), material)
  fuselage.rotation.x = Math.PI / 2
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11, 0.15, 1.5), material)
  const tail = new THREE.Mesh(new THREE.BoxGeometry(4, 0.12, 0.8), material)
  tail.position.z = 2
  group.add(fuselage, wing, tail)
  return group
}

export default function FlightScene({
  airport,
  cameraMode,
  flightState,
  resetCount,
  route,
  traffic,
  weather,
  timeOfDay,
}: FlightSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const modeRef = useRef(cameraMode)
  const resetRef = useRef(resetCount)
  const flightRef = useRef(flightState)
  const routeRef = useRef(route)
  const trafficRef = useRef(traffic)
  const weatherRef = useRef(weather)
  const timeRef = useRef(timeOfDay)
  useEffect(() => {
    modeRef.current = cameraMode
    resetRef.current = resetCount
    flightRef.current = flightState
    routeRef.current = route
    trafficRef.current = traffic
    weatherRef.current = weather
    timeRef.current = timeOfDay
  }, [cameraMode, flightState, resetCount, route, timeOfDay, traffic, weather])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 2400)
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.08
    renderer.xr.enabled = true
    renderer.domElement.className = 'flight-canvas'
    renderer.domElement.setAttribute('aria-label', 'Interactive 3D view of an aircraft and airport')
    renderer.domElement.setAttribute('role', 'img')
    host.appendChild(renderer.domElement)

    const ambient = new THREE.HemisphereLight(0xdce9e7, 0x54645d, 2.1)
    const sunlight = new THREE.DirectionalLight(0xffe6c1, 3.4)
    sunlight.position.set(-210, 280, 130)
    sunlight.castShadow = true
    sunlight.shadow.mapSize.set(1024, 1024)
    sunlight.shadow.camera.left = -260
    sunlight.shadow.camera.right = 260
    sunlight.shadow.camera.top = 280
    sunlight.shadow.camera.bottom = -280
    sunlight.shadow.bias = -0.00016
    scene.add(ambient, sunlight)
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(11, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xf3d9ae }),
    )
    scene.add(sun)

    const runwayLength = createAirport(scene, airport)
    const startZ = runwayLength * 0.28
    let aircraftRoot: THREE.Group | THREE.Object3D = createAircraft(scene)
    aircraftRoot.position.set(0, 0.18, startZ)
    const gearObjects: THREE.Object3D[] = []
    const propellerObjects: THREE.Object3D[] = []
    let disposed = false
    const loader = new OBJLoader()
    loader.load(
      '/models/cessna-172.obj',
      (model) => {
        if (disposed) {
          model.traverse((object) => {
            if (object instanceof THREE.Mesh) object.geometry.dispose()
          })
          return
        }
        const modelMaterials = {
          paint: new THREE.MeshStandardMaterial({ color: 0xdde5e1, metalness: 0.22, roughness: 0.42, side: THREE.DoubleSide }),
          accent: new THREE.MeshStandardMaterial({ color: 0xc36a4e, metalness: 0.12, roughness: 0.46, side: THREE.DoubleSide }),
          glass: new THREE.MeshPhysicalMaterial({ color: 0x5ca0a6, roughness: 0.2, transparent: true, opacity: 0.86, side: THREE.DoubleSide }),
          rubber: new THREE.MeshStandardMaterial({ color: 0x202426, roughness: 0.9, side: THREE.DoubleSide }),
          metal: new THREE.MeshStandardMaterial({ color: 0x8c9694, metalness: 0.68, roughness: 0.35, side: THREE.DoubleSide }),
        }
        model.traverse((object) => {
          const part = object.name.toLowerCase()
          if (part.includes('gear') || part.includes('tires')) gearObjects.push(object)
          if (part.includes('propeller')) propellerObjects.push(object)
          if (!(object instanceof THREE.Mesh)) return
          object.material = part.includes('cockpit')
            ? modelMaterials.glass
            : part.includes('propeller') || part.includes('fin')
              ? modelMaterials.accent
              : part.includes('tires')
                ? modelMaterials.rubber
                : part.includes('gear')
                  ? modelMaterials.metal
                  : modelMaterials.paint
          object.geometry.computeVertexNormals()
          object.castShadow = true
          object.receiveShadow = true
          if (part.includes('propeller')) {
            object.geometry.translate(0, -1.55, 5.95)
            object.position.set(0, 1.55, -5.95)
          }
        })
        model.position.set(0, 0.18, startZ)
        scene.add(model)
        aircraftRoot.visible = false
        aircraftRoot = model
      },
      undefined,
      (error) => console.error('Unable to load the local aircraft model; keeping the built-in aircraft visible.', error),
    )

    const trafficMeshes = new Map<string, THREE.Group>()
    const addTraffic = (aircraft: TrafficAircraft) => {
      const group = createTrafficAircraft()
      group.scale.setScalar(0.9)
      group.position.set(aircraft.eastMeters, aircraft.altitudeMeters, startZ - aircraft.northMeters)
      group.rotation.y = -aircraft.headingRadians
      scene.add(group)
      trafficMeshes.set(aircraft.id, group)
      return group
    }

    let routeRoot = new THREE.Group()
    scene.add(routeRoot)
    let renderedRoute = routeRef.current
    const drawRoute = (waypoints: RouteWaypoint[]) => {
      scene.remove(routeRoot)
      routeRoot.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
          object.geometry.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach((material) => material.dispose())
        }
      })
      routeRoot = new THREE.Group()
      const points = [new THREE.Vector3(0, 4, startZ), ...waypoints.map((waypoint) => (
        new THREE.Vector3(waypoint.eastMeters, 4, startZ - waypoint.northMeters)
      ))]
      if (points.length > 1) {
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(points),
          new THREE.LineDashedMaterial({ color: 0xe1b76c, dashSize: 10, gapSize: 6 }),
        )
        line.computeLineDistances()
        routeRoot.add(line)
        waypoints.forEach((waypoint) => {
          const marker = new THREE.Mesh(
            new THREE.SphereGeometry(2.5, 10, 8),
            new THREE.MeshBasicMaterial({ color: 0xf0c477 }),
          )
          marker.position.set(waypoint.eastMeters, 4, startZ - waypoint.northMeters)
          routeRoot.add(marker)
        })
      }
      scene.add(routeRoot)
      renderedRoute = waypoints
    }
    drawRoute(routeRef.current)

    const rainCount = 450
    const rainPositions = new Float32Array(rainCount * 3)
    for (let index = 0; index < rainCount; index += 1) {
      rainPositions[index * 3] = (Math.random() - 0.5) * 110
      rainPositions[index * 3 + 1] = Math.random() * 70
      rainPositions[index * 3 + 2] = (Math.random() - 0.5) * 110
    }
    const rainGeometry = new THREE.BufferGeometry()
    rainGeometry.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3))
    const precipitation = new THREE.Points(
      rainGeometry,
      new THREE.PointsMaterial({ color: 0xe0edf2, size: 0.42, transparent: true, opacity: 0 }),
    )
    scene.add(precipitation)

    const cloudMaterial = new THREE.MeshStandardMaterial({ color: 0xe2e5e1, roughness: 1, transparent: true, opacity: 0.78 })
    const clouds = new THREE.Group()
    for (let index = 0; index < 14; index += 1) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(25 + (index % 3) * 8, 9, 7), cloudMaterial)
      puff.position.set(-400 + index * 62, 150 + (index % 4) * 9, -470 - (index % 5) * 75)
      puff.scale.set(1.9, 0.44, 1)
      clouds.add(puff)
    }
    scene.add(clouds)

    const vrButton = VRButton.createButton(renderer)
    vrButton.className = 'webxr-entry'
    vrButton.setAttribute('aria-label', 'Enter WebXR flight view')
    host.appendChild(vrButton)

    let yaw = 0.32
    let pitch = 0.48
    let radius = 90
    let activePointer: number | null = null
    let lastPointerX = 0
    let lastPointerY = 0
    let previousMode = modeRef.current
    let previousReset = resetRef.current
    const target = new THREE.Vector3(0, 1.3, startZ)
    const applyCameraPreset = (mode: CameraMode) => {
      if (mode === 'tower') {
        yaw = -0.82
        pitch = 0.18
        radius = 105
      } else if (mode === 'top') {
        yaw = 0.16
        pitch = 1.35
        radius = 220
      } else if (mode === 'runway') {
        yaw = 0.15
        pitch = 1.05
        radius = 760
      } else {
        yaw = 0.32
        pitch = 0.48
        radius = 90
      }
    }
    const updateCamera = () => {
      const horizontal = radius * Math.cos(pitch)
      camera.position.set(
        target.x + Math.sin(yaw) * horizontal,
        target.y + radius * Math.sin(pitch),
        target.z + Math.cos(yaw) * horizontal,
      )
      camera.lookAt(target)
    }
    const pointerDown = (event: PointerEvent) => {
      activePointer = event.pointerId
      lastPointerX = event.clientX
      lastPointerY = event.clientY
      renderer.domElement.setPointerCapture(event.pointerId)
      renderer.domElement.classList.add('is-dragging')
    }
    const pointerMove = (event: PointerEvent) => {
      if (activePointer !== event.pointerId) return
      yaw -= (event.clientX - lastPointerX) * 0.005
      pitch = THREE.MathUtils.clamp(pitch + (event.clientY - lastPointerY) * 0.004, 0.035, 1.48)
      lastPointerX = event.clientX
      lastPointerY = event.clientY
      updateCamera()
    }
    const pointerUp = (event: PointerEvent) => {
      if (activePointer !== event.pointerId) return
      activePointer = null
      renderer.domElement.classList.remove('is-dragging')
      if (renderer.domElement.hasPointerCapture(event.pointerId)) renderer.domElement.releasePointerCapture(event.pointerId)
    }
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      radius = THREE.MathUtils.clamp(radius * (event.deltaY > 0 ? 1.08 : 0.92), 26, modeRef.current === 'runway' ? 1000 : 400)
      updateCamera()
    }
    renderer.domElement.addEventListener('pointerdown', pointerDown)
    renderer.domElement.addEventListener('pointermove', pointerMove)
    renderer.domElement.addEventListener('pointerup', pointerUp)
    renderer.domElement.addEventListener('pointercancel', pointerUp)
    renderer.domElement.addEventListener('wheel', wheel, { passive: false })

    const resizeObserver = new ResizeObserver(() => {
      const width = host.clientWidth
      const height = host.clientHeight
      if (width === 0 || height === 0) return
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
    })
    resizeObserver.observe(host)

    const skyDay = new THREE.Color(0x9eb6b8)
    const skyNight = new THREE.Color(0x111c2c)
    const skyColor = skyDay.clone()
    const fog = new THREE.Fog(skyColor, 360, 1120)
    scene.background = skyColor
    scene.fog = fog
    const daylight = (hour: number) => THREE.MathUtils.clamp(Math.sin((hour - 6) / 12 * Math.PI), 0.06, 1)
    const updateEnvironment = () => {
      const weatherNow = weatherRef.current
      const lightLevel = daylight(timeRef.current)
      skyColor.copy(skyDay).lerp(skyNight, 1 - lightLevel)
      if (weatherNow.preset === 'overcast' || weatherNow.preset === 'rain' || weatherNow.preset === 'snow') {
        skyColor.lerp(new THREE.Color(0x89969a), 0.46)
      }
      fog.color.copy(skyColor)
      fog.far = weatherNow.preset === 'rain' ? 520 : weatherNow.preset === 'overcast' ? 780 : Math.max(400, weatherNow.visibilityKilometers * 260)
      if (modeRef.current === 'runway') fog.far = Math.max(fog.far, 1200)
      ambient.intensity = 0.45 + lightLevel * 1.8
      sunlight.intensity = 0.15 + lightLevel * (weatherNow.preset === 'overcast' ? 1.2 : 3.1)
      sunlight.color.set(lightLevel < 0.2 ? 0x9eb8ea : 0xffe6c1)
      sun.visible = lightLevel > 0.16
      clouds.visible = weatherNow.preset !== 'clear'
      cloudMaterial.opacity = weatherNow.preset === 'overcast' ? 0.92 : 0.78
      const isPrecipitating = weatherNow.preset === 'rain' || weatherNow.preset === 'snow'
      ;(precipitation.material as THREE.PointsMaterial).opacity = isPrecipitating ? 0.68 : 0
      ;(precipitation.material as THREE.PointsMaterial).size = weatherNow.preset === 'snow' ? 1.15 : 0.42
      ;(precipitation.material as THREE.PointsMaterial).color.set(weatherNow.preset === 'snow' ? 0xf1f4ef : 0xc8d7e5)
    }
    applyCameraPreset(modeRef.current)
    updateCamera()
    updateEnvironment()
    const timer = new THREE.Timer()
    const animate = () => {
      timer.update()
      const delta = Math.min(timer.getDelta(), 0.04)
      if (modeRef.current !== previousMode) {
        previousMode = modeRef.current
        applyCameraPreset(previousMode)
      }
      if (resetRef.current !== previousReset) {
        previousReset = resetRef.current
        applyCameraPreset(modeRef.current)
      }

      const state = flightRef.current
      const agl = Math.max(0, state.altitudeMeters - airport.elevationMeters)
      const aircraftX = state.eastMeters
      const aircraftZ = startZ - state.northMeters
      if (modeRef.current === 'runway') {
        target.set(0, 0, 0)
      } else {
        target.set(aircraftX, 1.3 + agl, aircraftZ)
      }
      aircraftRoot.position.set(aircraftX, 0.18 + agl, aircraftZ)
      aircraftRoot.rotation.order = 'YXZ'
      aircraftRoot.rotation.set(state.pitchRadians, -state.headingRadians, -state.rollRadians)
      gearObjects.forEach((object) => { object.visible = state.gearDown })
      propellerObjects.forEach((object) => { object.rotation.z += delta * (state.engineOn ? 34 : 2) })
      aircraftRoot.traverse((object) => {
        if (object.userData.animatePropeller) object.rotation.z += delta * (state.engineOn ? 34 : 2)
      })

      const activeTraffic = trafficRef.current
      for (const aircraft of activeTraffic) {
        const mesh = trafficMeshes.get(aircraft.id) ?? addTraffic(aircraft)
        mesh.position.set(aircraft.eastMeters, aircraft.altitudeMeters, startZ - aircraft.northMeters)
        mesh.rotation.y = -aircraft.headingRadians
      }
      for (const [id, mesh] of trafficMeshes) {
        if (activeTraffic.some((aircraft) => aircraft.id === id)) continue
        scene.remove(mesh)
        mesh.traverse((object) => {
          if (!(object instanceof THREE.Mesh)) return
          object.geometry.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach((material) => material.dispose())
        })
        trafficMeshes.delete(id)
      }
      if (routeRef.current !== renderedRoute) drawRoute(routeRef.current)
      clouds.position.x = Math.sin(state.seconds * 0.008) * 12
      precipitation.position.set(aircraftX, agl + 22, aircraftZ)
      const positions = precipitation.geometry.getAttribute('position') as THREE.BufferAttribute
      for (let index = 0; index < rainCount; index += 1) {
        let y = positions.getY(index) - delta * (weatherRef.current.preset === 'snow' ? 3.8 : 24)
        let x = positions.getX(index) + weatherRef.current.windSpeedKnots * 0.006
        if (y < 0) {
          y = 70
          x = (Math.random() - 0.5) * 110
          positions.setZ(index, (Math.random() - 0.5) * 110)
        }
        positions.setXY(index, x, y)
      }
      positions.needsUpdate = true
      updateEnvironment()
      updateCamera()
      renderer.render(scene, camera)
    }
    renderer.setAnimationLoop(animate)

    return () => {
      disposed = true
      renderer.setAnimationLoop(null)
      timer.dispose()
      resizeObserver.disconnect()
      renderer.domElement.removeEventListener('pointerdown', pointerDown)
      renderer.domElement.removeEventListener('pointermove', pointerMove)
      renderer.domElement.removeEventListener('pointerup', pointerUp)
      renderer.domElement.removeEventListener('pointercancel', pointerUp)
      renderer.domElement.removeEventListener('wheel', wheel)
      vrButton.remove()
      renderer.dispose()
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh) && !(object instanceof THREE.Line) && !(object instanceof THREE.Points)) return
        object.geometry.dispose()
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        materials.forEach((material) => material.dispose())
      })
      renderer.domElement.remove()
    }
  }, [airport, airport.id])

  return <div className="flight-scene" ref={hostRef} />
}
