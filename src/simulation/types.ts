export type AirportId = 'KHHR' | 'KSEZ' | 'KTVL'

export type WeatherPreset = 'clear' | 'overcast' | 'rain' | 'snow'

export type Airport = {
  id: AirportId
  name: string
  city: string
  elevationMeters: number
  runwayHeadingDegrees: number
  runwayDesignation: string
  runwayLengthMeters: number
  terrain: 'coastal' | 'desert' | 'alpine'
}

export type Weather = {
  preset: WeatherPreset
  windDirectionDegrees: number
  windSpeedKnots: number
  visibilityKilometers: number
  temperatureCelsius: number
}

export type FlightControls = {
  pitch: number
  roll: number
  rudder: number
  throttle: number
  brake: number
}

export type Autopilot = {
  enabled: boolean
  headingDegrees: number
  altitudeMeters: number
  airspeedKnots: number
}

export type FlightState = {
  eastMeters: number
  northMeters: number
  altitudeMeters: number
  headingRadians: number
  pitchRadians: number
  rollRadians: number
  pitchRate: number
  rollRate: number
  airspeedMetersPerSecond: number
  verticalSpeedMetersPerSecond: number
  fuelGallons: number
  throttle: number
  engineOn: boolean
  gearDown: boolean
  flapSetting: 0 | 1 | 2
  paused: boolean
  phase: 'ground' | 'airborne' | 'crashed'
  seconds: number
  autopilot: Autopilot
}

export type FlightTelemetry = {
  indicatedAirspeedKnots: number
  groundSpeedKnots: number
  altitudeFeet: number
  verticalSpeedFeetPerMinute: number
  headingDegrees: number
  engineRpm: number
  fuelGallons: number
  fuelPercent: number
  angleOfAttackDegrees: number
  gForce: number
  phase: FlightState['phase']
}

export type RouteWaypoint = {
  id: string
  name: string
  eastMeters: number
  northMeters: number
}

export type TrafficAircraft = {
  id: string
  eastMeters: number
  northMeters: number
  altitudeMeters: number
  headingRadians: number
}

export type MissionId = 'first-takeoff' | 'pattern-work' | 'precision-landing'

export type MissionDefinition = {
  id: MissionId
  title: string
  description: string
  airportId: AirportId
  objective: 'takeoff' | 'pattern' | 'landing'
  targetAltitudeFeet: number
  targetAirspeedKnots: number
  timeLimitSeconds: number
}

export type ReplayFrame = {
  seconds: number
  phase: FlightState['phase']
  eastMeters: number
  northMeters: number
  altitudeMeters: number
  headingRadians: number
  pitchRadians: number
  rollRadians: number
  airspeedMetersPerSecond: number
  engineOn: boolean
  gearDown: boolean
  flapSetting: FlightState['flapSetting']
}

export type FlightReport = {
  id: string
  startedAt: string
  endedAt: string
  airportId: AirportId
  missionId: MissionId | null
  durationSeconds: number
  distanceNauticalMiles: number
  maxAltitudeFeet: number
  maxAirspeedKnots: number
  fuelUsedGallons: number
  score: number
  outcome: 'landed' | 'crashed' | 'ended'
  replay: ReplayFrame[]
}
