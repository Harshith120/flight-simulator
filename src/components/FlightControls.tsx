import { useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { Activity, AudioLines, Pause, PlaneTakeoff, Power, RotateCcw, Settings2 } from 'lucide-react'
import type { FlightControls, FlightState } from '../simulation/types'

type FlightControlsProps = {
  state: FlightState
  controls: FlightControls
  gamepadConnected: boolean
  onThrottle: (value: number) => void
  onEngine: () => void
  onGear: () => void
  onFlaps: () => void
  onAutopilot: () => void
  onPause: () => void
  onReset: () => void
  onEnd: () => void
  onAxis: (axis: 'pitch' | 'roll', value: number) => void
}

function StickControl({ controls, onAxis }: Pick<FlightControlsProps, 'controls' | 'onAxis'>) {
  const stickRef = useRef<HTMLDivElement>(null)
  const activePointer = useRef<number | null>(null)

  const updateStick = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pad = stickRef.current
    if (!pad) return
    const bounds = pad.getBoundingClientRect()
    const roll = Math.max(-1, Math.min(1, (event.clientX - bounds.left - bounds.width / 2) / (bounds.width / 2)))
    const pitch = Math.max(-1, Math.min(1, -(event.clientY - bounds.top - bounds.height / 2) / (bounds.height / 2)))
    onAxis('roll', roll)
    onAxis('pitch', pitch)
  }

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    activePointer.current = event.pointerId
    event.currentTarget.setPointerCapture(event.pointerId)
    updateStick(event)
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointer.current === event.pointerId) updateStick(event)
  }

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointer.current !== event.pointerId) return
    activePointer.current = null
    onAxis('roll', 0)
    onAxis('pitch', 0)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }

  return (
    <div
      className="joystick-pad"
      ref={stickRef}
      role="application"
      aria-label="Touch joystick. Drag left or right to roll and up or down to pitch."
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <span className="joystick-crosshair joystick-crosshair-x" />
      <span className="joystick-crosshair joystick-crosshair-y" />
      <span
        className="joystick-knob"
        style={{ left: `${50 + controls.roll * 36}%`, top: `${50 - controls.pitch * 36}%` }}
      />
      <span className="joystick-caption">PITCH / ROLL</span>
    </div>
  )
}

export default function FlightControlsPanel({
  state,
  controls,
  gamepadConnected,
  onThrottle,
  onEngine,
  onGear,
  onFlaps,
  onAutopilot,
  onPause,
  onReset,
  onEnd,
  onAxis,
}: FlightControlsProps) {
  return (
    <section className="flight-controls-panel" aria-label="Flight controls">
      <div className="controls-heading">
        <div>
          <span className="panel-kicker">AIRCRAFT CONTROLS</span>
          <h2>Flight controls</h2>
        </div>
        <span className={gamepadConnected ? 'gamepad-status connected' : 'gamepad-status'}>
          <Activity size={13} /> {gamepadConnected ? 'GAMEPAD CONNECTED' : 'KEYBOARD / MOUSE'}
        </span>
      </div>

      <div className="controls-main">
        <div className="throttle-control">
          <div className="control-readout">
            <label htmlFor="throttle">THROTTLE</label>
            <strong>{Math.round(controls.throttle * 100)}<small>%</small></strong>
          </div>
          <input
            id="throttle"
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={controls.throttle}
            onChange={(event) => onThrottle(Number(event.currentTarget.value))}
            aria-label="Engine throttle"
          />
          <div className="throttle-labels"><span>IDLE</span><span>FULL POWER</span></div>
        </div>

        <StickControl controls={controls} onAxis={onAxis} />

        <div className="switch-bank">
          <button type="button" className={state.engineOn ? 'switch-button active' : 'switch-button'} onClick={onEngine}>
            <Power size={16} /><span>ENGINE</span><strong>{state.engineOn ? 'RUNNING' : 'OFF'}</strong>
          </button>
          <button type="button" className={state.gearDown ? 'switch-button active' : 'switch-button'} onClick={onGear}>
            <PlaneTakeoff size={16} /><span>LANDING GEAR</span><strong>{state.gearDown ? 'DOWN' : 'UP'}</strong>
          </button>
          <button type="button" className={state.flapSetting > 0 ? 'switch-button active' : 'switch-button'} onClick={onFlaps}>
            <Settings2 size={16} /><span>FLAPS</span><strong>{state.flapSetting === 0 ? 'UP' : `${state.flapSetting * 10}°`}</strong>
          </button>
          <button type="button" className={state.autopilot.enabled ? 'switch-button active' : 'switch-button'} onClick={onAutopilot}>
            <AudioLines size={16} /><span>AUTOPILOT</span><strong>{state.autopilot.enabled ? 'ENGAGED' : 'STANDBY'}</strong>
          </button>
        </div>
      </div>

      <div className="controls-footer">
        <div className="keyboard-hint"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span>FLIGHT AXES</span><kbd>Q</kbd><kbd>E</kbd><span>RUDDER</span><kbd>G</kbd><span>GEAR</span><kbd>F</kbd><span>FLAPS</span></div>
        <div className="session-actions">
          <button type="button" className="subtle-action" onClick={onReset}><RotateCcw size={14} /> RESET</button>
          <button type="button" className="subtle-action" onClick={onPause}><Pause size={14} /> {state.paused ? 'RESUME' : 'PAUSE'}</button>
          <button type="button" className="end-flight-button" onClick={onEnd}>END FLIGHT</button>
        </div>
      </div>
    </section>
  )
}
