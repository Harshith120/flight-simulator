import type { FlightReport, ReplayFrame } from './types'
import { airports } from './airports'

const FLIGHT_LOG_KEY = 'aerosim.flight-log.v1'
const MAX_SAVED_FLIGHTS = 12

const isRecord = (value: unknown): value is Record<string, unknown> => (
  typeof value === 'object' && value !== null && !Array.isArray(value)
)

function normalizeReport(value: unknown): FlightReport | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.airportId !== 'string') return null
  const airport = airports.find((candidate) => candidate.id === value.airportId)
  if (!airport || !Array.isArray(value.replay)) return null

  const replay = value.replay.flatMap((entry) => {
    if (!isRecord(entry)) return []
    const numberKeys = ['seconds', 'eastMeters', 'northMeters', 'altitudeMeters', 'headingRadians', 'pitchRadians', 'rollRadians', 'airspeedMetersPerSecond']
    if (numberKeys.some((key) => typeof entry[key] !== 'number' || !Number.isFinite(entry[key]))) return []
    const flapSetting: ReplayFrame['flapSetting'] = entry.flapSetting === 1 || entry.flapSetting === 2 ? entry.flapSetting : 0
    const phase: ReplayFrame['phase'] = entry.phase === 'ground' || entry.phase === 'airborne' || entry.phase === 'crashed'
      ? entry.phase
      : (entry.altitudeMeters as number) > airport.elevationMeters + 1 ? 'airborne' : 'ground'
    return [{
      seconds: entry.seconds as number,
      phase,
      eastMeters: entry.eastMeters as number,
      northMeters: entry.northMeters as number,
      altitudeMeters: entry.altitudeMeters as number,
      headingRadians: entry.headingRadians as number,
      pitchRadians: entry.pitchRadians as number,
      rollRadians: entry.rollRadians as number,
      airspeedMetersPerSecond: entry.airspeedMetersPerSecond as number,
      engineOn: typeof entry.engineOn === 'boolean' ? entry.engineOn : false,
      gearDown: typeof entry.gearDown === 'boolean' ? entry.gearDown : true,
      flapSetting,
    }]
  })

  const numberValue = (key: string) => typeof value[key] === 'number' && Number.isFinite(value[key]) ? value[key] as number : 0
  const outcome = value.outcome === 'landed' || value.outcome === 'crashed' ? value.outcome : 'ended'
  const missions = ['first-takeoff', 'pattern-work', 'precision-landing']
  const missionId = typeof value.missionId === 'string' && missions.includes(value.missionId) ? value.missionId as FlightReport['missionId'] : null
  return {
    id: value.id,
    startedAt: typeof value.startedAt === 'string' ? value.startedAt : new Date(0).toISOString(),
    endedAt: typeof value.endedAt === 'string' ? value.endedAt : new Date(0).toISOString(),
    airportId: airport.id,
    missionId,
    durationSeconds: numberValue('durationSeconds'),
    distanceNauticalMiles: numberValue('distanceNauticalMiles'),
    maxAltitudeFeet: numberValue('maxAltitudeFeet'),
    maxAirspeedKnots: numberValue('maxAirspeedKnots'),
    fuelUsedGallons: numberValue('fuelUsedGallons'),
    score: numberValue('score'),
    outcome,
    replay,
  }
}

export function readFlightReports(): FlightReport[] {
  try {
    const raw = localStorage.getItem(FLIGHT_LOG_KEY)
    if (!raw) return []

    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) throw new TypeError('Flight log must be an array')
    const reports = value.flatMap((report) => {
      const normalized = normalizeReport(report)
      if (normalized) return [normalized]
      console.warn('Skipped an invalid entry in the local flight log.')
      return []
    })
    return reports.slice(0, MAX_SAVED_FLIGHTS)
  } catch (error) {
    console.error('Unable to read the local flight log.', error)
    return []
  }
}

export function saveFlightReport(report: FlightReport): FlightReport[] {
  const reports = [report, ...readFlightReports()].slice(0, MAX_SAVED_FLIGHTS)
  try {
    localStorage.setItem(FLIGHT_LOG_KEY, JSON.stringify(reports))
  } catch (error) {
    console.error('Unable to save the flight report to local storage.', error)
    throw new Error('Flight report could not be saved. Check browser storage availability.', { cause: error })
  }
  return reports
}

export function clearFlightReports(): void {
  try {
    localStorage.removeItem(FLIGHT_LOG_KEY)
  } catch (error) {
    console.error('Unable to clear the local flight log.', error)
    throw new Error('Flight log could not be cleared.', { cause: error })
  }
}
