import { AlertTriangle, Compass, Fuel, Gauge, Radio, TrendingUp, Wind } from 'lucide-react'
import type { FlightState, FlightTelemetry, Weather } from '../simulation/types'

type CockpitPanelProps = {
  state: FlightState
  telemetry: FlightTelemetry
  weather: Weather
  atcMessage: string
}

function VerticalInstrument({
  label,
  value,
  unit,
  min,
  max,
  color = 'green',
}: {
  label: string
  value: number
  unit: string
  min: number
  max: number
  color?: string
}) {
  const normalized = Math.min(1, Math.max(0, (value - min) / (max - min)))
  return (
    <article className="cockpit-instrument vertical-instrument">
      <div className="instrument-title">{label}</div>
      <div className="vertical-scale">
        <div className="instrument-track"><span className={`instrument-fill ${color}`} style={{ height: `${normalized * 100}%` }} /></div>
        <div className="instrument-scale"><i /><i /><i /><i /><i /></div>
      </div>
      <strong>{Math.round(value)}<small>{unit}</small></strong>
    </article>
  )
}

function AttitudeIndicator({ pitch, roll }: { pitch: number; roll: number }) {
  const pitchOffset = Math.max(-35, Math.min(35, pitch * 1.45))
  return (
    <article className="cockpit-instrument attitude-instrument">
      <div className="instrument-title">ATTITUDE</div>
      <div className="attitude-window">
        <div className="attitude-sky" style={{ transform: `rotate(${-roll}deg) translateY(${pitchOffset}px)` }}>
          <div className="attitude-ground" />
          <span className="horizon-line" />
          <span className="horizon-tick horizon-tick-left" />
          <span className="horizon-tick horizon-tick-right" />
        </div>
        <div className="attitude-aircraft"><i /><span /><i /></div>
      </div>
      <div className="instrument-caption">ROLL {roll.toFixed(0)}° <span>·</span> PITCH {pitch.toFixed(0)}°</div>
    </article>
  )
}

export default function CockpitPanel({ state, telemetry, weather, atcMessage }: CockpitPanelProps) {
  const alerts = [
    ...(telemetry.indicatedAirspeedKnots < 42 && state.phase === 'airborne' ? ['LOW AIRSPEED'] : []),
    ...(telemetry.fuelPercent < 20 ? ['LOW FUEL'] : []),
    ...(state.phase === 'crashed' ? ['HARD LANDING'] : []),
  ]

  return (
    <section className="cockpit-panel" aria-label="Live cockpit instruments">
      <div className="panel-section-heading">
        <span><Gauge size={15} /> LIVE INSTRUMENTS</span>
        <span className="instrument-live"><i /> TELEMETRY LIVE</span>
      </div>
      <div className="cockpit-grid">
        <VerticalInstrument label="AIRSPEED" value={telemetry.indicatedAirspeedKnots} unit="KT" min={0} max={160} />
        <AttitudeIndicator pitch={telemetry.angleOfAttackDegrees} roll={state.rollRadians * 180 / Math.PI} />
        <VerticalInstrument label="ALTITUDE" value={telemetry.altitudeFeet} unit="FT" min={0} max={10000} color="blue" />
        <article className="cockpit-instrument digital-instrument">
          <div className="instrument-title">HEADING</div>
          <Compass size={21} />
          <strong>{Math.round(telemetry.headingDegrees).toString().padStart(3, '0')}<small>°</small></strong>
          <span className="instrument-caption">MAGNETIC</span>
        </article>
        <article className="cockpit-instrument digital-instrument">
          <div className="instrument-title">VERTICAL SPEED</div>
          <TrendingUp size={19} />
          <strong>{Math.round(telemetry.verticalSpeedFeetPerMinute)}<small>FPM</small></strong>
          <span className="instrument-caption">{telemetry.verticalSpeedFeetPerMinute >= 0 ? 'CLIMB' : 'DESCENT'}</span>
        </article>
        <article className="cockpit-instrument digital-instrument">
          <div className="instrument-title">ENGINE RPM</div>
          <Wind size={19} />
          <strong>{telemetry.engineRpm.toLocaleString()}<small>RPM</small></strong>
          <span className="instrument-caption">{state.engineOn ? 'ENGINE RUNNING' : 'ENGINE OFF'}</span>
        </article>
        <article className="cockpit-instrument digital-instrument fuel-instrument">
          <div className="instrument-title">FUEL REMAINING</div>
          <Fuel size={19} />
          <strong>{telemetry.fuelGallons.toFixed(1)}<small>GAL</small></strong>
          <div className="fuel-bar"><span style={{ width: `${telemetry.fuelPercent}%` }} /></div>
        </article>
        <article className="cockpit-instrument digital-instrument">
          <div className="instrument-title">FLIGHT MODE</div>
          <Radio size={19} />
          <strong className="mode-value">{state.autopilot.enabled ? 'AUTO' : state.phase.toUpperCase()}</strong>
          <span className="instrument-caption">{state.gearDown ? 'GEAR DOWN' : 'GEAR UP'} · FLAPS {state.flapSetting}</span>
        </article>
      </div>

      <div className="cockpit-lower">
        <div className="cockpit-alerts" aria-live="polite">
          {alerts.length > 0
            ? alerts.map((alert) => <span className="alert-chip" key={alert}><AlertTriangle size={13} /> {alert}</span>)
            : <span className="systems-nominal"><i /> ALL SYSTEMS NOMINAL</span>}
        </div>
        <div className="atc-callout"><span>ATC</span><p>{atcMessage}</p></div>
        <div className="wind-readout">WIND <strong>{Math.round(weather.windDirectionDegrees)}° / {weather.windSpeedKnots.toFixed(0)} KT</strong></div>
      </div>
    </section>
  )
}
