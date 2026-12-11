import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  Airplay,
  BookOpen,
  Cloud,
  CloudRain,
  CloudSnow,
  Compass,
  Crosshair,
  Fuel,
  Gamepad2,
  Map as MapIcon,
  Moon,
  Navigation,
  Plane,
  Radio,
  Sun,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react'
import FlightScene, { type CameraMode } from './FlightScene'
import CockpitPanel from './components/CockpitPanel'
import FlightControlsPanel from './components/FlightControls'
import FlightLogbook from './components/FlightLogbook'
import MissionBoard, { type MissionStatus } from './components/MissionBoard'
import MovingMap from './components/MovingMap'
import { airports, defaultWeather, getAirport, missions } from './simulation/airports'
import { FlightAudio, type WarningTone } from './simulation/audio'
import { clamp, createInitialFlightState, getTelemetry, metersToFeet, stepFlight } from './simulation/flightModel'
import { clearFlightReports, readFlightReports, saveFlightReport } from './simulation/storage'
import type {
  Airport,
  AirportId,
  FlightControls,
  FlightReport,
  FlightState,
  ReplayFrame,
  RouteWaypoint,
  TrafficAircraft,
  Weather,
  WeatherPreset,
} from './simulation/types'
import './App.css'

type ViewId = 'flight' | 'cockpit' | 'map' | 'missions' | 'logbook'

const viewItems: { id: ViewId; label: string; icon: typeof Airplay }[] = [
  { id: 'flight', label: 'Flight deck', icon: Airplay },
  { id: 'cockpit', label: 'Instruments', icon: Activity },
  { id: 'map', label: 'Navigation', icon: MapIcon },
  { id: 'missions', label: 'Missions', icon: Crosshair },
  { id: 'logbook', label: 'Logbook', icon: BookOpen },
]

const initialControls: FlightControls = { pitch: 0, roll: 0, rudder: 0, throttle: 0, brake: 0 }

const recordFrame = (state: FlightState): ReplayFrame => ({
  seconds: state.seconds,
  phase: state.phase,
  eastMeters: state.eastMeters,
  northMeters: state.northMeters,
  altitudeMeters: state.altitudeMeters,
  headingRadians: state.headingRadians,
  pitchRadians: state.pitchRadians,
  rollRadians: state.rollRadians,
  airspeedMetersPerSecond: state.airspeedMetersPerSecond,
  engineOn: state.engineOn,
  gearDown: state.gearDown,
  flapSetting: state.flapSetting,
})

function createLocalTraffic(airport: Airport, seconds: number): TrafficAircraft[] {
  const firstAngle = seconds * 0.018
  const secondAngle = seconds * 0.014 + Math.PI
  return [
    {
      id: 'local-traffic-01',
      eastMeters: 130 + Math.sin(firstAngle) * 90,
      northMeters: 270 + Math.cos(firstAngle) * 130,
      altitudeMeters: airport.elevationMeters + 170,
      headingRadians: firstAngle,
    },
    {
      id: 'local-traffic-02',
      eastMeters: -210 + Math.sin(secondAngle) * 120,
      northMeters: -220 + Math.cos(secondAngle) * 105,
      altitudeMeters: airport.elevationMeters + 235,
      headingRadians: secondAngle,
    },
  ]
}

function formatClock(hour: number) {
  const wholeHours = Math.floor(hour) % 24
  const minutes = Math.round((hour - Math.floor(hour)) * 60)
  return `${wholeHours.toString().padStart(2, '0')}:${(minutes % 60).toString().padStart(2, '0')}`
}

function routeForAirport(airport: Airport): RouteWaypoint[] {
  if (airport.id === 'KSEZ') {
    return [
      { id: 'red-rock', name: 'RED ROCK', eastMeters: 850, northMeters: 1350 },
      { id: 'mesa', name: 'MESA', eastMeters: -500, northMeters: 1950 },
      { id: 'SEZ', name: 'SEZ', eastMeters: -850, northMeters: 500 },
    ]
  }
  if (airport.id === 'KTVL') {
    return [
      { id: 'shore', name: 'SHORE', eastMeters: 950, northMeters: 1000 },
      { id: 'ridge', name: 'RIDGE', eastMeters: -700, northMeters: 1650 },
      { id: 'TVL', name: 'TVL', eastMeters: -600, northMeters: 250 },
    ]
  }
  return [
    { id: 'coast', name: 'COAST', eastMeters: 900, northMeters: 1050 },
    { id: 'pier', name: 'PIER', eastMeters: -700, northMeters: 1650 },
    { id: 'HHR', name: 'HHR', eastMeters: -350, northMeters: 350 },
  ]
}

function App() {
  const [activeView, setActiveView] = useState<ViewId>('flight')
  const [cameraMode, setCameraMode] = useState<CameraMode>('chase')
  const [resetCount, setResetCount] = useState(0)
  const [airport, setAirport] = useState<Airport>(airports[0])
  const [weather, setWeather] = useState<Weather>(defaultWeather)
  const [timeOfDay, setTimeOfDay] = useState(14)
  const [flightState, setFlightState] = useState<FlightState>(() => createInitialFlightState(airports[0]))
  const [controls, setControls] = useState<FlightControls>(initialControls)
  const [reports, setReports] = useState<FlightReport[]>(readFlightReports)
  const [gamepadConnected, setGamepadConnected] = useState(false)
  const [audioMuted, setAudioMuted] = useState(true)
  const [notice, setNotice] = useState('')
  const [mission, setMission] = useState<(typeof missions)[number] | null>(null)
  const [missionStatus, setMissionStatus] = useState<MissionStatus>('idle')
  const [missionStartedAt, setMissionStartedAt] = useState(0)
  const [route, setRoute] = useState<RouteWaypoint[]>([])
  const [replay, setReplay] = useState<FlightReport | null>(null)
  const [replayIndex, setReplayIndex] = useState(0)
  const [replayPlaying, setReplayPlaying] = useState(false)

  const flightRef = useRef(flightState)
  const controlsRef = useRef(controls)
  const airportRef = useRef(airport)
  const weatherRef = useRef(weather)
  const missionRef = useRef(mission)
  const missionStatusRef = useRef(missionStatus)
  const reportsRef = useRef(reports)
  const replayRef = useRef(replay)
  const audioMutedRef = useRef(audioMuted)
  const audioRef = useRef<FlightAudio | null>(null)
  const flightStartedAtRef = useRef<Date | null>(null)
  const replayFramesRef = useRef<ReplayFrame[]>([])
  const lastRecordedAtRef = useRef(0)
  const flightFinishedRef = useRef(false)
  const missionStartedAtRef = useRef(0)
  const airborneDuringFlightRef = useRef(false)
  const maxAltitudeRef = useRef(0)
  const maxAirspeedRef = useRef(0)
  const finishFlightRef = useRef<(state: FlightState, outcome: FlightReport['outcome']) => void>(() => {})

  const updateControls = useCallback((patch: Partial<FlightControls>) => {
    const next = { ...controlsRef.current, ...patch }
    controlsRef.current = next
    setControls(next)
  }, [])

  const updateFlight = useCallback((patch: Partial<FlightState> | ((current: FlightState) => FlightState)) => {
    const current = flightRef.current
    const next = typeof patch === 'function' ? patch(current) : { ...current, ...patch }
    flightRef.current = next
    setFlightState(next)
  }, [])

  const saveReport = useCallback((finalState: FlightState, outcome: FlightReport['outcome']) => {
    if (flightFinishedRef.current) return
    flightFinishedRef.current = true
    const startedAt = flightStartedAtRef.current ?? new Date()
    const elapsed = Math.max(0, finalState.seconds)
    const frames = replayFramesRef.current.slice(-1800)
    const finalFrame = recordFrame(finalState)
    if (frames.length === 0 || frames[frames.length - 1].seconds !== finalFrame.seconds) frames.push(finalFrame)
    const fuelUsed = Math.max(0, 40 - finalState.fuelGallons)
    const landingPenalty = outcome === 'landed' ? Math.max(0, Math.abs(finalState.verticalSpeedMetersPerSecond * 196.85) - 300) * 0.35 : 0
    const speedPenalty = Math.max(0, maxAirspeedRef.current - 100) * 3
    const score = outcome === 'crashed' ? 0 : Math.round(clamp(1000 - landingPenalty - speedPenalty - fuelUsed * 3, 0, 1000))
    const report: FlightReport = {
      id: globalThis.crypto?.randomUUID?.() ?? `flight-${Date.now()}`,
      startedAt: startedAt.toISOString(),
      endedAt: new Date().toISOString(),
      airportId: airportRef.current.id,
      missionId: missionRef.current?.id ?? null,
      durationSeconds: elapsed,
      distanceNauticalMiles: Math.hypot(finalState.eastMeters, finalState.northMeters) / 1852,
      maxAltitudeFeet: maxAltitudeRef.current,
      maxAirspeedKnots: maxAirspeedRef.current,
      fuelUsedGallons: fuelUsed,
      score,
      outcome,
      replay: frames,
    }

    try {
      const saved = saveFlightReport(report)
      reportsRef.current = saved
      setReports(saved)
      setNotice(`Flight report saved locally · score ${score}`)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Flight report could not be saved.')
      console.error('Flight completion could not be recorded.', error)
    }

    if (missionStatusRef.current === 'active') {
      const activeMission = missionRef.current
      const completed = outcome !== 'crashed' && (
        activeMission?.objective === 'takeoff'
          ? maxAltitudeRef.current >= activeMission.targetAltitudeFeet
          : outcome === 'landed'
      )
      const nextStatus: MissionStatus = completed ? 'complete' : 'failed'
      missionStatusRef.current = nextStatus
      setMissionStatus(nextStatus)
    }
    const pausedState = { ...finalState, paused: true }
    flightRef.current = pausedState
    setFlightState(pausedState)
  }, [])

  useEffect(() => {
    weatherRef.current = weather
  }, [weather])
  useEffect(() => {
    finishFlightRef.current = saveReport
  }, [saveReport])

  const beginFlight = useCallback((selectedMission: (typeof missions)[number] | null = null) => {
    const nextAirport = selectedMission ? getAirport(selectedMission.airportId) : airportRef.current
    airportRef.current = nextAirport
    setAirport(nextAirport)
    const initialState = createInitialFlightState(nextAirport)
    flightRef.current = initialState
    setFlightState(initialState)
    const resetControls = { ...initialControls }
    controlsRef.current = resetControls
    setControls(resetControls)
    missionRef.current = selectedMission
    setMission(selectedMission)
    const status: MissionStatus = selectedMission ? 'active' : 'idle'
    missionStatusRef.current = status
    setMissionStatus(status)
    missionStartedAtRef.current = 0
    setMissionStartedAt(0)
    flightStartedAtRef.current = new Date()
    replayFramesRef.current = [recordFrame(initialState)]
    lastRecordedAtRef.current = 0
    maxAltitudeRef.current = metersToFeet(nextAirport.elevationMeters)
    maxAirspeedRef.current = 0
    airborneDuringFlightRef.current = false
    flightFinishedRef.current = false
    setReplay(null)
    setReplayPlaying(false)
    setReplayIndex(0)
    setRoute([])
    setNotice(selectedMission ? `Mission ready · ${selectedMission.title}` : 'New flight initialized.')
    setActiveView(selectedMission ? 'missions' : 'flight')
  }, [])

  const toggleEngine = useCallback(() => {
    const current = flightRef.current
    if (!current.engineOn && current.fuelGallons <= 0) {
      setNotice('Engine start unavailable: the aircraft is out of fuel.')
      return
    }
    if (current.engineOn) {
      updateFlight({ engineOn: false })
      setNotice('Engine shut down.')
      return
    }
    updateFlight({ engineOn: true, paused: false })
    setNotice('Engine started. Taxi and departure clearance are simulated locally.')
  }, [updateFlight])

  const toggleAudio = useCallback(async () => {
    if (!audioMutedRef.current) {
      audioMutedRef.current = true
      setAudioMuted(true)
      setNotice('Engine and warning sounds muted.')
      return
    }
    try {
      if (!audioRef.current) audioRef.current = new FlightAudio()
      await audioRef.current.enable()
      audioMutedRef.current = false
      setAudioMuted(false)
      setNotice('Engine and warning sounds enabled.')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Audio could not be enabled.')
      console.error('Unable to enable simulator audio.', error)
    }
  }, [])

  const toggleGear = useCallback(() => {
    const current = flightRef.current
    if (current.phase === 'ground' && current.gearDown) {
      setNotice('Landing gear cannot be retracted while on the ground.')
      return
    }
    if (current.airspeedMetersPerSecond * 1.943844 > 140) {
      setNotice('Landing gear speed limit exceeded.')
      return
    }
    updateFlight({ gearDown: !current.gearDown })
  }, [updateFlight])

  const toggleFlaps = useCallback(() => {
    const current = flightRef.current
    if (current.airspeedMetersPerSecond * 1.943844 > 85) {
      setNotice('Reduce airspeed below 85 knots before changing flaps.')
      return
    }
    updateFlight((state) => ({ ...state, flapSetting: ((state.flapSetting + 1) % 3) as FlightState['flapSetting'] }))
  }, [updateFlight])

  const toggleAutopilot = useCallback(() => {
    const current = flightRef.current
    if (current.phase !== 'airborne' && !current.autopilot.enabled) {
      setNotice('Autopilot can be engaged after takeoff.')
      return
    }
    updateFlight((state) => ({
      ...state,
      autopilot: {
        ...state.autopilot,
        enabled: !state.autopilot.enabled,
        headingDegrees: state.headingRadians * 180 / Math.PI,
        altitudeMeters: state.altitudeMeters + 250,
        airspeedKnots: Math.max(55, state.airspeedMetersPerSecond * 1.943844),
      },
    }))
  }, [updateFlight])

  const handleAirportChange = useCallback((id: AirportId) => {
    const nextAirport = getAirport(id)
    airportRef.current = nextAirport
    beginFlight()
    setNotice(`Airport changed to ${nextAirport.name}. Flight state reset to the departure runway.`)
  }, [beginFlight])

  const startReplay = useCallback((report: FlightReport) => {
    const nextAirport = getAirport(report.airportId)
    airportRef.current = nextAirport
    setAirport(nextAirport)
    const initialState = createInitialFlightState(nextAirport)
    flightRef.current = { ...initialState, paused: true }
    setFlightState(flightRef.current)
    setReplay(report)
    replayRef.current = report
    setMission(null)
    missionRef.current = null
    setMissionStatus('idle')
    missionStatusRef.current = 'idle'
    setReplayIndex(0)
    setReplayPlaying(true)
    setActiveView('logbook')
    setNotice('Flight replay loaded from local storage.')
  }, [])

  const toggleReplayPlaying = useCallback(() => setReplayPlaying((playing) => !playing), [])
  const setReplayPosition = useCallback((index: number) => setReplayIndex(index), [])
  const exitReplay = useCallback(() => {
    setReplay(null)
    replayRef.current = null
    setReplayPlaying(false)
    updateFlight({ paused: false })
  }, [updateFlight])

  const clearLogbook = useCallback(() => {
    if (!window.confirm('Delete all saved flights and replays from this browser?')) return
    try {
      clearFlightReports()
      reportsRef.current = []
      setReports([])
      setNotice('Local flight log cleared.')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Flight log could not be cleared.')
      console.error('Unable to clear local flight reports.', error)
    }
  }, [])

  const exportReport = useCallback((report: FlightReport) => {
    const file = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = `aerosim-${report.id}.json`
    link.click()
    URL.revokeObjectURL(url)
    setNotice('Flight report exported as JSON.')
  }, [])

  const createFlightPlan = useCallback(() => {
    const nextRoute = route.length ? [] : routeForAirport(airportRef.current)
    setRoute(nextRoute)
    setNotice(nextRoute.length ? `${nextRoute.length} local waypoints added to the flight plan.` : 'Flight plan cleared.')
  }, [route])

  const updateControlAxis = useCallback((axis: 'pitch' | 'roll', value: number) => {
    updateControls({ [axis]: value })
  }, [updateControls])

  useEffect(() => {
    const onGamepadConnected = () => setGamepadConnected(true)
    const onGamepadDisconnected = () => setGamepadConnected(false)
    window.addEventListener('gamepadconnected', onGamepadConnected)
    window.addEventListener('gamepaddisconnected', onGamepadDisconnected)

    const isTyping = (target: EventTarget | null) => target instanceof HTMLElement
      && (target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName))
    const setThrottle = (delta: number) => {
      const next = clamp(controlsRef.current.throttle + delta, 0, 1)
      const controlsNext = { ...controlsRef.current, throttle: next }
      controlsRef.current = controlsNext
      setControls(controlsNext)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTyping(event.target)) return
      const key = event.key.toLowerCase()
      if (key === ' ' && event.target instanceof HTMLButtonElement) return
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault()
      if (event.repeat && ['i', 'g', 'f', 'z', 'p'].includes(key)) return
      if (key === 'w' || key === 'arrowup') updateControls({ pitch: 1 })
      if (key === 's' || key === 'arrowdown') updateControls({ pitch: -1 })
      if (key === 'a' || key === 'arrowleft') updateControls({ roll: -1 })
      if (key === 'd' || key === 'arrowright') updateControls({ roll: 1 })
      if (key === 'q') updateControls({ rudder: -1 })
      if (key === 'e') updateControls({ rudder: 1 })
      if (key === ' ') updateControls({ brake: 1 })
      if (key === '=' || key === '+') setThrottle(0.03)
      if (key === '-' || key === '_') setThrottle(-0.03)
      if (key === 'i') toggleEngine()
      if (key === 'g') toggleGear()
      if (key === 'f') toggleFlaps()
      if (key === 'z') toggleAutopilot()
      if (key === 'p') updateFlight((state) => ({ ...state, paused: !state.paused }))
    }
    const onKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if (key === 'w' || key === 'arrowup' || key === 's' || key === 'arrowdown') updateControls({ pitch: 0 })
      if (key === 'a' || key === 'arrowleft' || key === 'd' || key === 'arrowright') updateControls({ roll: 0 })
      if (key === 'q' || key === 'e') updateControls({ rudder: 0 })
      if (key === ' ') updateControls({ brake: 0 })
    }
    const onBlur = () => updateControls({ pitch: 0, roll: 0, rudder: 0, brake: 0 })
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('gamepadconnected', onGamepadConnected)
      window.removeEventListener('gamepaddisconnected', onGamepadDisconnected)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [toggleAutopilot, toggleEngine, toggleFlaps, toggleGear, updateControls, updateFlight])

  useEffect(() => {
    let frameId = 0
    let lastTime = performance.now()
    let publishTimer = 0
    let lastInputPublish = 0
    let lastGamepadId: string | null = null
    let lastWarning: WarningTone = 'none'
    const animate = (now: number) => {
      const elapsed = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now

      const gamepads = navigator.getGamepads?.()
      const gamepad = gamepads ? Array.from(gamepads).find((candidate) => candidate !== null) : null
      const currentGamepadId = gamepad?.id ?? null
      if (currentGamepadId !== lastGamepadId) {
        lastGamepadId = currentGamepadId
        setGamepadConnected(currentGamepadId !== null)
        if (!gamepad) {
          controlsRef.current = { ...controlsRef.current, pitch: 0, roll: 0, rudder: 0 }
          setControls(controlsRef.current)
        }
      }
      if (gamepad) {
        const deadZone = (value: number) => Math.abs(value) < 0.08 ? 0 : value
        const axes = {
          roll: deadZone(gamepad.axes[0] ?? 0),
          pitch: -deadZone(gamepad.axes[1] ?? 0),
          rudder: deadZone(gamepad.axes[2] ?? 0),
        }
        controlsRef.current = {
          ...controlsRef.current,
          ...axes,
          throttle: clamp((1 - (gamepad.axes[3] ?? 1)) / 2, 0, 1),
        }
        if (now - lastInputPublish >= 100) {
          setControls(controlsRef.current)
          lastInputPublish = now
        }
      }

      if (!replayRef.current) {
        const before = flightRef.current
        const after = stepFlight(before, controlsRef.current, weatherRef.current, airportRef.current, elapsed)
        if (after !== before) {
          flightRef.current = after
          publishTimer += elapsed
          maxAltitudeRef.current = Math.max(maxAltitudeRef.current, metersToFeet(after.altitudeMeters))
          maxAirspeedRef.current = Math.max(maxAirspeedRef.current, after.airspeedMetersPerSecond * 1.943844)
          if (after.phase === 'airborne') airborneDuringFlightRef.current = true
          if (after.seconds - lastRecordedAtRef.current >= 1.5) {
            replayFramesRef.current.push(recordFrame(after))
            lastRecordedAtRef.current = after.seconds
          }
          const currentMission = missionRef.current
          if (missionStatusRef.current === 'active' && currentMission) {
            const altitudeFeet = metersToFeet(after.altitudeMeters)
            const airborne = after.phase === 'airborne'
            const landed = before.phase === 'airborne' && after.phase === 'ground'
            const completedTakeoff = currentMission.objective === 'takeoff' && airborne && altitudeFeet >= currentMission.targetAltitudeFeet
            const completedLanding = (currentMission.objective === 'landing' || currentMission.objective === 'pattern')
              && landed && after.airspeedMetersPerSecond * 1.943844 <= currentMission.targetAirspeedKnots
            if (after.phase === 'crashed') {
              missionStatusRef.current = 'failed'
              setMissionStatus('failed')
              finishFlightRef.current(after, 'crashed')
              setNotice('Hard landing detected. Flight report saved for review.')
            } else if (completedTakeoff) {
              finishFlightRef.current(after, 'ended')
              setNotice('Takeoff objective complete. Mission report saved.')
            } else if (completedLanding) {
              finishFlightRef.current(after, 'landed')
              setNotice('Landing objective complete. Mission report saved.')
            } else if (after.seconds - missionStartedAtRef.current > currentMission.timeLimitSeconds) {
              missionStatusRef.current = 'failed'
              setMissionStatus('failed')
              finishFlightRef.current(after, 'ended')
              setNotice('Mission time limit reached. Flight report saved.')
            }
          } else if (after.phase === 'crashed') {
            finishFlightRef.current(after, 'crashed')
            setNotice('Hard landing detected. Flight report saved for review.')
          }
          if (publishTimer >= 1 / 20) {
            setFlightState(flightRef.current)
            publishTimer = 0
          }
        }
      }

      const current = flightRef.current
      audioRef.current?.updateEngine(!audioMutedRef.current && current.engineOn, current.throttle)
      const warning: WarningTone = current.phase === 'crashed'
        ? 'crash'
        : current.fuelGallons < 5
          ? 'fuel'
          : current.phase === 'airborne' && current.airspeedMetersPerSecond * 1.943844 < 42
            ? 'stall'
            : 'none'
      if (warning !== lastWarning) {
        audioRef.current?.updateWarning(audioMutedRef.current ? 'none' : warning)
        lastWarning = warning
      }
      frameId = window.requestAnimationFrame(animate)
    }
    frameId = window.requestAnimationFrame(animate)
    return () => window.cancelAnimationFrame(frameId)
  }, [])

  useEffect(() => () => {
    void audioRef.current?.dispose()
  }, [])

  const replayFrame = replay?.replay[Math.min(replayIndex, Math.max(0, replay.replay.length - 1))]
  const displayState: FlightState = replayFrame
    ? { ...flightState, ...replayFrame, paused: true }
    : flightState
  const telemetry = getTelemetry(displayState, airport, weather)
  const traffic = useMemo(() => createLocalTraffic(airport, displayState.seconds), [airport, displayState.seconds])
  const missionElapsed = Math.max(0, displayState.seconds - missionStartedAt)
  const atcMessage = displayState.phase === 'crashed'
    ? 'Mayday acknowledged. Emergency services are responding at the runway.'
    : displayState.phase === 'airborne'
      ? `${airport.name} Tower, traffic observed. Maintain local pattern and report your approach.`
      : displayState.engineOn
        ? `${airport.name} Ground, taxi to Runway ${airport.runwayDesignation} via Alpha.`
        : `${airport.name} Ground, runway ${airport.runwayDesignation} is clear. Start-up approved.`

  const displayedHeading = Math.round(telemetry.headingDegrees).toString().padStart(3, '0')
  const environmentIcon = weather.preset === 'rain' ? CloudRain : weather.preset === 'snow' ? CloudSnow : weather.preset === 'overcast' ? Cloud : Sun
  const EnvironmentIcon = environmentIcon

  const handleWeatherChange = (preset: WeatherPreset) => {
    const presets: Record<WeatherPreset, Partial<Weather>> = {
      clear: { windSpeedKnots: 4, visibilityKilometers: 10, temperatureCelsius: 18 },
      overcast: { windSpeedKnots: 8, visibilityKilometers: 8, temperatureCelsius: 15 },
      rain: { windSpeedKnots: 12, visibilityKilometers: 3, temperatureCelsius: 12 },
      snow: { windSpeedKnots: 6, visibilityKilometers: 4, temperatureCelsius: 1 },
    }
    setWeather((current) => ({ ...current, ...presets[preset], preset }))
  }

  const renderSidePanel = () => {
    if (activeView === 'cockpit') {
      return <CockpitPanel state={displayState} telemetry={telemetry} weather={weather} atcMessage={atcMessage} />
    }
    if (activeView === 'map') {
      return <MovingMap state={displayState} airport={airport} route={route} traffic={traffic} onPlanRoute={createFlightPlan} />
    }
    if (activeView === 'missions') {
      return (
        <MissionBoard
          missions={missions}
          activeMission={mission?.id ?? null}
          status={missionStatus}
          elapsedSeconds={missionElapsed}
          reports={reports}
          onStart={beginFlight}
        />
      )
    }

    if (activeView === 'logbook') {
      return (
        <FlightLogbook
          reports={reports}
          replay={replay}
          replayIndex={replayIndex}
          replayPlaying={replayPlaying}
          onReplay={startReplay}
          onReplayIndex={setReplayPosition}
          onReplayPlaying={toggleReplayPlaying}
          onClear={clearLogbook}
          onStopReplay={exitReplay}
          onExport={exportReport}
        />
      )
    }

    return (
      <>
      <MovingMap state={displayState} airport={airport} route={route} traffic={traffic} onPlanRoute={createFlightPlan} />
      <section className="flight-summary-panel" aria-label="Flight summary and local traffic">
        <div className="panel-section-heading">
          <span><Activity size={15} /> FLIGHT STATUS</span>
          <span className={displayState.paused ? 'flight-state-chip paused' : 'flight-state-chip'}>{displayState.paused ? 'PAUSED' : displayState.phase.toUpperCase()}</span>
        </div>
        <div className="summary-metrics">
          <div className="summary-metric"><span>AIRSPEED</span><strong>{Math.round(telemetry.indicatedAirspeedKnots)} <small>KT</small></strong></div>
          <div className="summary-metric"><span>ALTITUDE</span><strong>{Math.round(telemetry.altitudeFeet).toLocaleString()} <small>FT</small></strong></div>
          <div className="summary-metric"><span>HEADING</span><strong>{displayedHeading}<small>°</small></strong></div>
          <div className="summary-metric"><span>FUEL</span><strong>{telemetry.fuelGallons.toFixed(1)} <small>GAL</small></strong></div>
        </div>
        <div className="fuel-progress"><span style={{ width: `${telemetry.fuelPercent}%` }} /></div>
        <div className="atc-callout"><span>ATC</span><p>{atcMessage}</p></div>
        <div className="traffic-summary">
          <div><Radio size={14} /><span>LOCAL TRAFFIC</span></div>
          <strong>{traffic.length} <small>AI AIRCRAFT</small></strong>
          <p>Traffic is simulated locally and is not connected to a network service.</p>
        </div>
        <div className="mission-quick-link">
          <div><Crosshair size={14} /><span>ACTIVE OBJECTIVE</span></div>
          <strong>{mission?.title ?? 'Free flight'}</strong>
          <p>{mission ? `${Math.max(0, mission.timeLimitSeconds - missionElapsed).toFixed(0)} seconds remaining` : 'Choose a local training scenario from Missions.'}</p>
          <button type="button" onClick={() => setActiveView('missions')}>OPEN MISSION BOARD</button>
        </div>
      </section>
      </>
    )
  }

  const trafficCount = traffic.length
  return (
    <main className="simulator">
      <aside className="sidebar">
        <a className="brand" href="#flight" aria-label="AeroSim flight deck">
          <span className="brand-mark"><Plane size={19} fill="currentColor" /></span>
          <span className="brand-name">aero<span>sim</span></span>
        </a>
        <div className="sidebar-label">SIMULATOR</div>
        <nav className="main-nav" aria-label="Simulator views">
          {viewItems.map(({ id, label, icon: Icon }) => (
            <button type="button" className={activeView === id ? 'nav-item active' : 'nav-item'} key={id} onClick={() => setActiveView(id)}>
              <Icon size={17} /><span>{label}</span>{id === 'missions' && missionStatus === 'active' && <span className="nav-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-divider" />
        <div className="sidebar-label">AIRCRAFT</div>
        <div className="aircraft-card">
          <span className="aircraft-thumb"><Plane size={21} /></span>
          <span className="aircraft-info"><strong>Cessna 172</strong><small>Single-engine trainer</small></span>
          <span className="aircraft-status-dot" />
        </div>
        <div className="sidebar-spacer" />
        <div className="sidebar-divider" />
        <div className="offline-card"><span className="offline-indicator" /> OFFLINE SIMULATION <small>LOCAL DATA ONLY</small></div>
        <div className="pilot-card"><div className="pilot-avatar">G</div><div className="pilot-info"><strong>Guest pilot</strong><small>Private pilot</small></div></div>
        <div className="sidebar-version">AEROSIM <span>·</span> PHASES 01–06</div>
      </aside>

      <section className="workspace" id="flight">
        <header className="topbar">
          <div className="breadcrumb"><span>AEROSIM</span><span className="breadcrumb-slash">/</span><strong>{viewItems.find((view) => view.id === activeView)?.label}</strong></div>
          <div className="topbar-actions">
            <span className="session-status"><span /> {displayState.engineOn ? 'ENGINE RUNNING' : 'SIMULATION READY'}</span>
            <span className="gamepad-indicator"><Gamepad2 size={15} /> {gamepadConnected ? 'GAMEPAD' : 'KEYBOARD'}</span>
            <button type="button" className="audio-toggle" onClick={toggleAudio} aria-label={audioMuted ? 'Enable engine and warning audio' : 'Mute engine and warning audio'}>
              {audioMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              <span>{audioMuted ? 'SOUND OFF' : 'SOUND ON'}</span>
            </button>
          </div>
        </header>

        <div className="workspace-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-line" /> FLIGHT SIMULATOR <span className="heading-separator">/</span> OFFLINE MODE</div>
              <h1>{activeView === 'flight' ? 'Free flight' : viewItems.find((view) => view.id === activeView)?.label}<span className="heading-period">.</span></h1>
              <p>{activeView === 'flight' ? 'Fly, explore, and build your hours.' : `Live simulation telemetry · ${airport.city}`}</p>
            </div>
            <div className="environment-toolbar">
              <label className="select-field">
                <span>AIRPORT</span>
                <select value={airport.id} onChange={(event) => handleAirportChange(event.currentTarget.value as AirportId)} aria-label="Select airport">
                  {airports.map((option) => <option value={option.id} key={option.id}>{option.name} · {option.id}</option>)}
                </select>
              </label>
              <label className="select-field weather-select">
                <span>WEATHER</span>
                <span className="weather-select-value"><EnvironmentIcon size={14} />
                  <select value={weather.preset} onChange={(event) => handleWeatherChange(event.currentTarget.value as WeatherPreset)} aria-label="Select weather">
                    <option value="clear">Clear</option><option value="overcast">Overcast</option><option value="rain">Rain</option><option value="snow">Snow</option>
                  </select>
                </span>
              </label>
            </div>
          </div>

          <section className="environment-strip" aria-label="Environment settings">
            <div className="environment-summary"><span><EnvironmentIcon size={15} /></span><strong>{weather.preset.toUpperCase()}</strong><small>{weather.temperatureCelsius}°C · {weather.visibilityKilometers} KM VIS</small></div>
            <label className="environment-slider"><Wind size={14} /><span>WIND</span><input type="range" min="0" max="25" value={weather.windSpeedKnots} onChange={(event) => {
              const windSpeedKnots = Number(event.currentTarget.value)
              setWeather((current) => ({ ...current, windSpeedKnots }))
            }} aria-label="Wind speed in knots" /><strong>{weather.windSpeedKnots} KT</strong></label>
            <label className="environment-slider"><Compass size={14} /><span>DIR</span><input type="range" min="0" max="359" value={weather.windDirectionDegrees} onChange={(event) => {
              const windDirectionDegrees = Number(event.currentTarget.value)
              setWeather((current) => ({ ...current, windDirectionDegrees }))
            }} aria-label="Wind direction in degrees" /><strong>{Math.round(weather.windDirectionDegrees)}°</strong></label>
            <label className="environment-slider time-slider"><Sun size={14} /><span>TIME</span><input type="range" min="0" max="23.9" step="0.1" value={timeOfDay} onChange={(event) => setTimeOfDay(Number(event.currentTarget.value))} aria-label="Time of day" /><strong>{formatClock(timeOfDay)}</strong></label>
            <span className="day-cycle-icon">{timeOfDay >= 19 || timeOfDay < 6 ? <Moon size={14} /> : <Sun size={14} />}</span>
          </section>

          <div className="sim-main-grid">
            <div className="sim-primary">
              <section className="scene-card" aria-label="Flight simulator 3D view">
                <div className="scene-topline">
                  <div className="scene-live"><span className="live-dot" /> LIVE FLIGHT <span className="scene-divider">/</span> RWY {airport.runwayDesignation}</div>
                  <div className="scene-weather"><span><Wind size={14} /></span><strong>{Math.round(weather.windDirectionDegrees)}° / {weather.windSpeedKnots} KT</strong><span className="weather-separator" /><strong>{formatClock(timeOfDay)}</strong></div>
                </div>
                <div className="scene-viewport">
                  <FlightScene
                    airport={airport}
                    cameraMode={cameraMode}
                    flightState={displayState}
                    resetCount={resetCount}
                    route={route}
                    traffic={traffic}
                    weather={weather}
                    timeOfDay={timeOfDay}
                  />
                  <div className="scene-vignette" />
                  <div className="compass-overlay"><span>HDG</span><Compass size={15} /><strong>{displayedHeading}°</strong></div>
                  <div className="flight-readout">
                    <span>ALTITUDE</span><strong>{Math.round(telemetry.altitudeFeet).toLocaleString()} <small>FT</small></strong>
                    <i />
                    <span>VERTICAL SPEED</span><strong>{Math.round(telemetry.verticalSpeedFeetPerMinute)} <small>FPM</small></strong>
                  </div>
                  {telemetry.indicatedAirspeedKnots < 42 && displayState.phase === 'airborne' && <div className="scene-warning">STALL WARNING · INCREASE AIRSPEED</div>}
                  {displayState.phase === 'crashed' && <div className="scene-warning crash-warning">HARD LANDING · FLIGHT ENDED</div>}
                  <div className="scene-hint"><span className="mouse-icon"><i /></span> DRAG TO ORBIT <span>·</span> SCROLL TO ZOOM</div>
                  <div className="scene-caption">
                    <span className="caption-aircraft"><Plane size={15} fill="currentColor" /></span>
                    <span><strong>Cessna 172 Skyhawk</strong><small>{displayState.engineOn ? `${Math.round(telemetry.indicatedAirspeedKnots)} KT · ${displayState.phase.toUpperCase()}` : 'ENGINE OFF · READY FOR START'}</small></span>
                  </div>
                  <span className="scene-traffic-badge"><Radio size={12} /> {trafficCount} LOCAL TRAFFIC</span>
                </div>
                <div className="scene-controls">
                  <div className="camera-control"><span className="control-label">CAMERA</span>
                    <div className="camera-options" role="group" aria-label="Camera view">
                      {(['chase', 'tower', 'top', 'runway'] as const).map((mode) => (
                        <button type="button" key={mode} className={cameraMode === mode ? 'camera-option selected' : 'camera-option'} aria-pressed={cameraMode === mode} onClick={() => setCameraMode(mode)}>
                          {mode === 'top' ? 'Top down' : mode[0].toUpperCase() + mode.slice(1)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="scene-controls-right">
                    <button className="reset-view" type="button" onClick={() => setResetCount((count) => count + 1)}>RESET VIEW</button>
                    <button className="start-flight-button" type="button" onClick={() => beginFlight()}>NEW FLIGHT</button>
                  </div>
                </div>
              </section>

              <FlightControlsPanel
                state={displayState}
                controls={controls}
                gamepadConnected={gamepadConnected}
                onThrottle={(value) => updateControls({ throttle: value })}
                onEngine={toggleEngine}
                onGear={toggleGear}
                onFlaps={toggleFlaps}
                onAutopilot={toggleAutopilot}
                onPause={() => updateFlight((current) => ({ ...current, paused: !current.paused }))}
                onReset={() => beginFlight(missionStatus === 'active' ? mission : null)}
                onEnd={() => saveReport(flightRef.current, airborneDuringFlightRef.current && flightRef.current.phase === 'ground' ? 'landed' : flightRef.current.phase === 'crashed' ? 'crashed' : 'ended')}
                onAxis={updateControlAxis}
              />
            </div>

            <aside className="flight-sidepanel">{renderSidePanel()}</aside>
          </div>

          <footer className="workspace-footer">
            <span><span className="footer-status-dot" /> LOCAL SIMULATION ACTIVE</span>
            <span>{airport.name.toUpperCase()} <i>·</i> {airport.id} <i>·</i> {Math.round(airport.elevationMeters * 3.28084)} FT</span>
            <span className="footer-storage"><Fuel size={12} /> REPORTS STORED ON THIS DEVICE</span>
          </footer>
        </div>
      </section>
      <div className={notice ? 'notice-toast visible' : 'notice-toast'} role="status" aria-live="polite">
        <Navigation size={14} /><span>{notice}</span><button type="button" aria-label="Dismiss notification" onClick={() => setNotice('')}>×</button>
      </div>
    </main>
  )
}

export default App
