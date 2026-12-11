import type { Airport, AirportId, MissionDefinition, Weather } from './types'

export const airports: Airport[] = [
  {
    id: 'KHHR',
    name: 'Hawthorne Municipal',
    city: 'Los Angeles, California',
    elevationMeters: 6.4,
    runwayHeadingDegrees: 250,
    runwayDesignation: '25',
    runwayLengthMeters: 1371,
    terrain: 'coastal',
  },
  {
    id: 'KSEZ',
    name: 'Sedona Airport',
    city: 'Sedona, Arizona',
    elevationMeters: 1473,
    runwayHeadingDegrees: 210,
    runwayDesignation: '21',
    runwayLengthMeters: 1604,
    terrain: 'desert',
  },
  {
    id: 'KTVL',
    name: 'Lake Tahoe Airport',
    city: 'South Lake Tahoe, California',
    elevationMeters: 1908,
    runwayHeadingDegrees: 180,
    runwayDesignation: '18',
    runwayLengthMeters: 2620,
    terrain: 'alpine',
  },
]

export const defaultWeather: Weather = {
  preset: 'clear',
  windDirectionDegrees: 280,
  windSpeedKnots: 4,
  visibilityKilometers: 10,
  temperatureCelsius: 18,
}

export const getSceneRunwayLength = (airport: Airport) => Math.max(580, airport.runwayLengthMeters * 0.42)

export const missions: MissionDefinition[] = [
  {
    id: 'first-takeoff',
    title: 'First solo',
    description: 'Bring the Skyhawk to flying speed and climb through 1,000 feet.',
    airportId: 'KHHR',
    objective: 'takeoff',
    targetAltitudeFeet: 1000,
    targetAirspeedKnots: 55,
    timeLimitSeconds: 240,
  },
  {
    id: 'pattern-work',
    title: 'Pattern work',
    description: 'Fly a simple circuit and return for a controlled landing.',
    airportId: 'KHHR',
    objective: 'pattern',
    targetAltitudeFeet: 1000,
    targetAirspeedKnots: 75,
    timeLimitSeconds: 600,
  },
  {
    id: 'precision-landing',
    title: 'Short-field landing',
    description: 'Return to the runway and touch down gently below 65 knots.',
    airportId: 'KSEZ',
    objective: 'landing',
    targetAltitudeFeet: 5000,
    targetAirspeedKnots: 65,
    timeLimitSeconds: 480,
  },
]

export function getAirport(id: AirportId): Airport {
  const airport = airports.find((candidate) => candidate.id === id)
  if (!airport) throw new RangeError(`Unknown airport: ${id}`)
  return airport
}
