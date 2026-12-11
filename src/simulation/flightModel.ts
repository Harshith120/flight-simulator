import type { Airport, FlightControls, FlightState, FlightTelemetry, Weather } from './types'

const GRAVITY = 9.80665
const AIRCRAFT_MASS_KG = 1110
const WING_AREA_M2 = 16.2
const METERS_PER_SECOND_TO_KNOTS = 1.943844
const METERS_TO_FEET = 3.28084

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
export const normalizeDegrees = (value: number) => ((value % 360) + 360) % 360
export const knotsToMetersPerSecond = (knots: number) => knots / METERS_PER_SECOND_TO_KNOTS
export const metersToFeet = (meters: number) => meters * METERS_TO_FEET

export function createInitialFlightState(airport: Airport): FlightState {
  return {
    eastMeters: 0,
    northMeters: 0,
    altitudeMeters: airport.elevationMeters,
    headingRadians: 0,
    pitchRadians: 0,
    rollRadians: 0,
    pitchRate: 0,
    rollRate: 0,
    airspeedMetersPerSecond: 0,
    verticalSpeedMetersPerSecond: 0,
    fuelGallons: 40,
    throttle: 0,
    engineOn: false,
    gearDown: true,
    flapSetting: 0,
    paused: false,
    phase: 'ground',
    seconds: 0,
    autopilot: {
      enabled: false,
      headingDegrees: airport.runwayHeadingDegrees,
      altitudeMeters: airport.elevationMeters + 300,
      airspeedKnots: 80,
    },
  }
}

function getAutopilotControls(state: FlightState): FlightControls {
  const altitudeError = state.autopilot.altitudeMeters - state.altitudeMeters
  const heading = normalizeDegrees(state.autopilot.headingDegrees)
  const currentHeading = normalizeDegrees(state.headingRadians * 180 / Math.PI)
  const headingError = ((heading - currentHeading + 540) % 360) - 180
  const targetRoll = clamp(headingError * 0.012, -0.42, 0.42)
  const targetSpeed = knotsToMetersPerSecond(state.autopilot.airspeedKnots)

  return {
    pitch: clamp(altitudeError * 0.006 - state.verticalSpeedMetersPerSecond * 0.09, -0.65, 0.65),
    roll: clamp((targetRoll - state.rollRadians) * 2.5, -1, 1),
    rudder: clamp(headingError * 0.008, -0.35, 0.35),
    throttle: clamp(state.throttle + (targetSpeed - state.airspeedMetersPerSecond) * 0.025, 0.15, 1),
    brake: 0,
  }
}

export function stepFlight(
  previous: FlightState,
  manualControls: FlightControls,
  weather: Weather,
  airport: Airport,
  elapsedSeconds: number,
): FlightState {
  if (previous.paused || previous.phase === 'crashed') return previous

  const dt = clamp(elapsedSeconds, 0, 0.05)
  if (dt === 0) return previous

  const controls = previous.autopilot.enabled ? getAutopilotControls(previous) : manualControls
  const throttle = clamp(controls.throttle, 0, 1)
  const altitudeAboveGround = Math.max(0, previous.altitudeMeters - airport.elevationMeters)
  const densityRatio = Math.max(0.58, Math.exp(-altitudeAboveGround / 8500))
  const speed = previous.airspeedMetersPerSecond
  const flapLift = previous.flapSetting * 0.16
  const liftCoefficient = clamp(0.28 + previous.pitchRadians * 1.9 + flapLift, 0.05, 1.35)
  const liftNewtons = 0.5 * 1.225 * densityRatio * speed ** 2 * WING_AREA_M2 * liftCoefficient
  const liftRatio = liftNewtons / (AIRCRAFT_MASS_KG * GRAVITY)
  const rollingDrag = previous.phase === 'ground' ? 0.16 : 0
  const brakingDrag = controls.brake * (previous.phase === 'ground' ? 6.5 : 0.12)
  const thrust = previous.engineOn ? throttle * 4.1 : 0
  const drag = 0.00155 * speed ** 2 + rollingDrag + brakingDrag
  const acceleration = thrust - drag
  const airspeed = Math.max(0, speed + acceleration * dt)
  const pitchRate = previous.pitchRate + (controls.pitch * 0.72 - previous.pitchRate * 1.55) * dt
  const rollRate = previous.rollRate + (controls.roll * 1.35 - previous.rollRate * 1.7) * dt
  const pitch = clamp(previous.pitchRadians + pitchRate * dt, -0.48, 0.55)
  const roll = clamp(previous.rollRadians + rollRate * dt, -1.08, 1.08)
  const onGround = previous.phase === 'ground'
  const turnRate = onGround
    ? controls.rudder * clamp(airspeed / 18, 0, 1) * 0.22
    : GRAVITY * Math.tan(roll) / Math.max(airspeed, 8) + controls.rudder * 0.035
  const heading = previous.headingRadians + turnRate * dt
  const lift = 0.5 * 1.225 * densityRatio * airspeed ** 2 * WING_AREA_M2
    * clamp(0.28 + pitch * 1.9 + flapLift, 0.05, 1.35)
  const verticalAcceleration = (lift / AIRCRAFT_MASS_KG) - GRAVITY - previous.verticalSpeedMetersPerSecond * 0.42
  let verticalSpeed = previous.verticalSpeedMetersPerSecond + verticalAcceleration * dt
  let altitude = previous.altitudeMeters + verticalSpeed * dt
  let phase: FlightState['phase'] = previous.phase

  if (phase === 'ground' && altitudeAboveGround === 0) {
    if (airspeed > 29 && liftRatio > 0.96 && pitch > 0.08 && previous.gearDown) {
      phase = 'airborne'
      verticalSpeed = Math.max(verticalSpeed, 0.7)
      altitude = airport.elevationMeters + 0.05
    } else {
      verticalSpeed = 0
      altitude = airport.elevationMeters
    }
  } else if (altitude <= airport.elevationMeters) {
    if (phase === 'airborne' && (Math.abs(verticalSpeed) > 5.2 || !previous.gearDown)) {
      phase = 'crashed'
      altitude = airport.elevationMeters
    } else {
      phase = 'ground'
      altitude = airport.elevationMeters
      verticalSpeed = 0
    }
  }

  const windSpeed = previous.phase === 'ground' && airspeed < 1
    ? 0
    : weather.windSpeedKnots * 0.514444
  const windDirection = (weather.windDirectionDegrees - airport.runwayHeadingDegrees) * Math.PI / 180
  const groundEast = airspeed * Math.sin(heading) - windSpeed * Math.sin(windDirection)
  const groundNorth = airspeed * Math.cos(heading) - windSpeed * Math.cos(windDirection)
  const fuelBurn = previous.engineOn ? (0.0019 + throttle * 0.00065) * dt : 0
  const fuelGallons = Math.max(0, previous.fuelGallons - fuelBurn)

  return {
    ...previous,
    eastMeters: previous.eastMeters + groundEast * dt,
    northMeters: previous.northMeters + groundNorth * dt,
    altitudeMeters: altitude,
    headingRadians: heading,
    pitchRadians: pitch,
    rollRadians: roll,
    pitchRate,
    rollRate,
    airspeedMetersPerSecond: airspeed,
    verticalSpeedMetersPerSecond: verticalSpeed,
    fuelGallons,
    throttle: previous.engineOn ? throttle : 0,
    seconds: previous.seconds + dt,
    phase,
  }
}

export function getTelemetry(state: FlightState, airport: Airport, weather: Weather): FlightTelemetry {
  const windMetersPerSecond = state.phase === 'ground' && state.airspeedMetersPerSecond < 1
    ? 0
    : weather.windSpeedKnots * 0.514444
  const windDirection = (weather.windDirectionDegrees - airport.runwayHeadingDegrees) * Math.PI / 180
  const headingDegrees = normalizeDegrees(airport.runwayHeadingDegrees + state.headingRadians * 180 / Math.PI)
  const groundEast = state.airspeedMetersPerSecond * Math.sin(state.headingRadians)
    - windMetersPerSecond * Math.sin(windDirection)
  const groundNorth = state.airspeedMetersPerSecond * Math.cos(state.headingRadians)
    - windMetersPerSecond * Math.cos(windDirection)
  const groundSpeed = Math.hypot(groundEast, groundNorth)

  return {
    indicatedAirspeedKnots: state.airspeedMetersPerSecond * METERS_PER_SECOND_TO_KNOTS,
    groundSpeedKnots: groundSpeed * METERS_PER_SECOND_TO_KNOTS,
    altitudeFeet: metersToFeet(state.altitudeMeters),
    verticalSpeedFeetPerMinute: state.verticalSpeedMetersPerSecond * METERS_TO_FEET * 60,
    headingDegrees,
    engineRpm: state.engineOn ? Math.round(700 + state.throttle * 1750) : 0,
    fuelGallons: state.fuelGallons,
    fuelPercent: clamp(state.fuelGallons / 40 * 100, 0, 100),
    angleOfAttackDegrees: state.pitchRadians * 180 / Math.PI,
    gForce: clamp(1 + state.rollRadians * 0.1, 0.2, 2.5),
    phase: state.phase,
  }
}
