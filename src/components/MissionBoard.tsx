import { CheckCircle2, Clock3, Flag, PlaneLanding, PlaneTakeoff, Target } from 'lucide-react'
import type { FlightReport, MissionDefinition, MissionId } from '../simulation/types'

export type MissionStatus = 'idle' | 'active' | 'complete' | 'failed'

type MissionBoardProps = {
  missions: MissionDefinition[]
  activeMission: MissionId | null
  status: MissionStatus
  elapsedSeconds: number
  reports: FlightReport[]
  onStart: (mission: MissionDefinition) => void
}

const formatTime = (seconds: number) => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`

export default function MissionBoard({
  missions,
  activeMission,
  status,
  elapsedSeconds,
  reports,
  onStart,
}: MissionBoardProps) {
  return (
    <section className="mission-board" aria-label="Flight missions">
      <div className="panel-section-heading">
        <span><Flag size={15} /> FLIGHT SCHOOL</span>
        <span className="map-coordinate">LOCAL CHALLENGES</span>
      </div>
      {status === 'active' && activeMission && (
        <div className="mission-active-banner">
          <div className="mission-active-icon"><Target size={17} /></div>
          <div><span>MISSION IN PROGRESS</span><strong>{missions.find((mission) => mission.id === activeMission)?.title}</strong></div>
          <span className="mission-clock"><Clock3 size={13} /> {formatTime(elapsedSeconds)}</span>
          <span className="mission-state-dot" />
        </div>
      )}
      {status === 'complete' && (
        <div className="mission-result success"><CheckCircle2 size={17} /> MISSION COMPLETE — REPORT SAVED TO YOUR LOGBOOK</div>
      )}
      {status === 'failed' && (
        <div className="mission-result failed">MISSION ENDED — REVIEW YOUR FLIGHT REPORT AND TRY AGAIN</div>
      )}
      <div className="mission-list">
        {missions.map((mission, index) => {
          const completed = reports.some((report) => (
            report.missionId === mission.id
            && (report.outcome === 'landed' || (mission.objective === 'takeoff' && report.maxAltitudeFeet >= mission.targetAltitudeFeet))
          ))
          const Icon = mission.objective === 'landing' ? PlaneLanding : PlaneTakeoff
          return (
            <article className={activeMission === mission.id && status === 'active' ? 'mission-card selected' : 'mission-card'} key={mission.id}>
              <span className="mission-number">0{index + 1}</span>
              <span className="mission-icon"><Icon size={18} /></span>
              <div className="mission-copy">
                <strong>{mission.title}</strong>
                <p>{mission.description}</p>
                <div className="mission-objectives"><span><Target size={12} /> {mission.targetAltitudeFeet.toLocaleString()} FT TARGET</span><span><Clock3 size={12} /> {Math.round(mission.timeLimitSeconds / 60)} MIN</span></div>
              </div>
              <button type="button" className={completed ? 'mission-start completed' : 'mission-start'} onClick={() => onStart(mission)} disabled={status === 'active' && activeMission === mission.id}>
                {completed ? 'REPLAY' : status === 'active' && activeMission === mission.id ? 'ACTIVE' : 'START'}
              </button>
            </article>
          )
        })}
      </div>
      <p className="mission-disclaimer">Training scenarios use an approximate browser flight model. They are for simulation practice, not real-world flight training.</p>
    </section>
  )
}
