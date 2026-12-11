import { MapPin, Navigation2, Plane, Route } from 'lucide-react'
import { getSceneRunwayLength } from '../simulation/airports'
import type { Airport, FlightState, RouteWaypoint, TrafficAircraft } from '../simulation/types'

type MovingMapProps = {
  state: FlightState
  airport: Airport
  route: RouteWaypoint[]
  traffic: TrafficAircraft[]
  onPlanRoute: () => void
}

export default function MovingMap({ state, airport, route, traffic, onPlanRoute }: MovingMapProps) {
  const runwayLength = getSceneRunwayLength(airport)
  const runwayNorth = runwayLength * 0.28
  const points = [
    { eastMeters: 0, northMeters: runwayNorth - runwayLength / 2 },
    { eastMeters: 0, northMeters: runwayNorth + runwayLength / 2 },
    state,
    ...route,
    ...traffic,
  ]
  const minEast = Math.min(...points.map((point) => point.eastMeters))
  const maxEast = Math.max(...points.map((point) => point.eastMeters))
  const minNorth = Math.min(...points.map((point) => point.northMeters))
  const maxNorth = Math.max(...points.map((point) => point.northMeters))
  const centerEast = (minEast + maxEast) / 2
  const centerNorth = (minNorth + maxNorth) / 2
  const scale = Math.min(360 / Math.max(1000, maxEast - minEast), 220 / Math.max(1000, maxNorth - minNorth))
  const mapX = (east: number) => 250 + (east - centerEast) * scale
  const mapY = (north: number) => 180 - (north - centerNorth) * scale
  const runwayX = mapX(0)
  const runwayY = mapY(runwayNorth)
  const runwayHalfLength = Math.max(18, runwayLength * scale / 2)
  const aircraftX = mapX(state.eastMeters)
  const aircraftY = mapY(state.northMeters)
  const distanceMeters = Math.hypot(state.eastMeters, runwayNorth - state.northMeters)
  const bearing = ((airport.runwayHeadingDegrees + Math.atan2(-state.eastMeters, runwayNorth - state.northMeters) * 180 / Math.PI) % 360 + 360) % 360
  const routePoints = route.map((waypoint) => `${mapX(waypoint.eastMeters)},${mapY(waypoint.northMeters)}`).join(' ')

  return (
    <section className="moving-map-panel" aria-label="GPS moving map">
      <div className="panel-section-heading">
        <span><Route size={15} /> AIRPORT OVERVIEW</span>
        <span className="map-coordinate">{airport.id} · RUNWAY-UP</span>
      </div>
      <div className="map-approach-info" aria-label="Runway guidance">
        <span><MapPin size={13} /> RWY <strong>{airport.runwayDesignation}</strong></span>
        <span>DIST <strong>{(distanceMeters / 1852).toFixed(1)} NM</strong></span>
        <span>BEARING <strong>{distanceMeters < 1 ? '—' : `${String(Math.round(bearing) % 360).padStart(3, '0')}°`}</strong></span>
      </div>
      <div className="map-canvas">
        <svg viewBox="0 0 500 360" role="img" aria-label={`Airport overview at ${airport.name}, showing aircraft and runway ${airport.runwayDesignation}`}>
          <defs>
            <pattern id="map-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#d8e3da" strokeWidth="0.7" />
            </pattern>
          </defs>
          <rect width="500" height="360" fill="#eff4ee" />
          <rect width="500" height="360" fill="url(#map-grid)" />
          <line x1={runwayX} y1={runwayY - runwayHalfLength - 28} x2={runwayX} y2={runwayY + runwayHalfLength + 28} className="map-approach-line" />
          <line x1={aircraftX} y1={aircraftY} x2={runwayX} y2={runwayY} className="map-return-line" />
          <g className="map-runway" transform={`translate(${runwayX} ${runwayY})`}>
            <rect x="-7" y={-runwayHalfLength} width="14" height={runwayHalfLength * 2} rx="2" />
            <path d={`M0 ${-runwayHalfLength + 5} V${runwayHalfLength - 5}`} strokeDasharray="5 5" />
          </g>
          <text x={runwayX + 13} y={runwayY - runwayHalfLength - 4} className="map-runway-label">RWY {airport.runwayDesignation}</text>
          {route.length > 1 && <polyline className="map-route" points={routePoints} />}
          {route.map((waypoint, index) => (
            <g key={waypoint.id} transform={`translate(${mapX(waypoint.eastMeters)} ${mapY(waypoint.northMeters)})`}>
              <circle r="7" className="map-waypoint" />
              <text x="12" y="4" className="map-waypoint-label">{waypoint.name || `WP${index + 1}`}</text>
            </g>
          ))}
          {traffic.map((aircraft) => (
            <g key={aircraft.id} transform={`translate(${mapX(aircraft.eastMeters)} ${mapY(aircraft.northMeters)}) rotate(${aircraft.headingRadians * 180 / Math.PI})`}>
              <path d="M0 -9 L4 6 L0 4 L-4 6 Z" className="traffic-symbol" />
            </g>
          ))}
          <g transform={`translate(${aircraftX} ${aircraftY}) rotate(${state.headingRadians * 180 / Math.PI})`}>
            <circle r="12" className="map-aircraft-halo" />
            <path d="M0 -10 L4 7 L0 4 L-4 7 Z" className="map-aircraft-symbol" />
          </g>
          <text x="20" y="30" className="map-scale">RUNWAY {airport.runwayDesignation} ↑ · {airport.runwayHeadingDegrees}°</text>
          <text x="20" y="340" className="map-scale">100 PX ≈ {(100 / scale / 1852).toFixed(1)} NM</text>
          <text x="480" y="340" textAnchor="end" className="map-altitude">ALT {Math.round(state.altitudeMeters * 3.28084).toLocaleString()} FT</text>
        </svg>
        <span className="map-route-badge"><Navigation2 size={12} /> {route.length ? `${route.length} WAYPOINTS` : 'NO FLIGHT PLAN'}</span>
      </div>
      <div className="map-footer">
        <span><i className="map-legend-plane"><Plane size={12} /></i> AIRCRAFT</span>
        <span><i className="map-legend-traffic" /> TRAFFIC</span>
        <span><i className="map-legend-route" /> ROUTE</span>
        <button type="button" className="plan-route-button" onClick={onPlanRoute}>{route.length ? 'CLEAR FLIGHT PLAN' : 'CREATE FLIGHT PLAN'}</button>
      </div>
      <p className="map-disclaimer">Schematic view; runway symbol may be enlarged. Bearing and distance are to runway center.</p>
    </section>
  )
}
