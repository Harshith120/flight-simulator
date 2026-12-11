import { useEffect } from 'react'
import { BookOpen, CirclePlay, Download, Pause, Trash2 } from 'lucide-react'
import type { FlightReport } from '../simulation/types'

type FlightLogbookProps = {
  reports: FlightReport[]
  replay: FlightReport | null
  replayIndex: number
  replayPlaying: boolean
  onReplay: (report: FlightReport) => void
  onReplayIndex: (index: number) => void
  onReplayPlaying: () => void
  onClear: () => void
  onStopReplay: () => void
  onExport: (report: FlightReport) => void
}

const duration = (seconds: number) => `${Math.floor(seconds / 60)}m ${Math.floor(seconds % 60)}s`

export default function FlightLogbook({
  reports,
  replay,
  replayIndex,
  replayPlaying,
  onReplay,
  onReplayIndex,
  onReplayPlaying,
  onClear,
  onStopReplay,
  onExport,
}: FlightLogbookProps) {
  useEffect(() => {
    if (!replayPlaying || !replay) return
    const timer = window.setInterval(() => {
      if (replayIndex >= replay.replay.length - 1) {
        onReplayPlaying()
        return
      }
      onReplayIndex(replayIndex + 1)
    }, 750)
    return () => window.clearInterval(timer)
  }, [onReplayIndex, onReplayPlaying, replay, replayIndex, replayPlaying])

  return (
    <section className="logbook-panel" aria-label="Flight logbook">
      <div className="panel-section-heading">
        <span><BookOpen size={15} /> FLIGHT LOGBOOK</span>
        <div className="logbook-actions">
          <span className="map-coordinate">{reports.length} SAVED FLIGHTS</span>
          {reports.length > 0 && <button type="button" className="text-action danger" onClick={onClear}><Trash2 size={12} /> CLEAR</button>}
        </div>
      </div>
      {replay && (
        <div className="replay-console">
          <div className="replay-title"><span>FLIGHT REPLAY</span><strong>{new Date(replay.startedAt).toLocaleString()}</strong></div>
          <button type="button" className="replay-button" onClick={onReplayPlaying} aria-label={replayPlaying ? 'Pause replay' : 'Play replay'}>
            {replayPlaying ? <Pause size={15} /> : <CirclePlay size={16} />}
          </button>
          <input
            type="range"
            min="0"
            max={Math.max(0, replay.replay.length - 1)}
            value={replayIndex}
            onChange={(event) => onReplayIndex(Number(event.currentTarget.value))}
            aria-label="Replay flight position"
          />
          <span className="replay-time">{replay.replay[replayIndex]?.seconds.toFixed(0) ?? 0}s</span>
          <button type="button" className="text-action" onClick={onStopReplay}>EXIT</button>
        </div>
      )}
      {reports.length === 0 ? (
        <div className="empty-logbook"><BookOpen size={28} /><strong>Your flight history starts here</strong><p>End or complete a flight to save its report and replay locally.</p></div>
      ) : (
        <div className="flight-report-list">
          {reports.map((report) => (
            <article className="flight-report" key={report.id}>
              <div className={report.outcome === 'crashed' ? 'report-status crashed' : 'report-status'}>{report.outcome === 'landed' ? 'LANDED' : report.outcome.toUpperCase()}</div>
              <div className="report-main">
                <strong>{report.missionId ? report.missionId.replaceAll('-', ' ') : 'Free flight'}</strong>
                <span>{new Date(report.startedAt).toLocaleString()} · {report.airportId}</span>
              </div>
              <div className="report-stat"><span>DURATION</span><strong>{duration(report.durationSeconds)}</strong></div>
              <div className="report-stat"><span>DISTANCE</span><strong>{report.distanceNauticalMiles.toFixed(1)} NM</strong></div>
              <div className="report-score"><span>SCORE</span><strong>{report.score}</strong></div>
              <button type="button" className="report-icon-button" onClick={() => onExport(report)} aria-label="Export flight report"><Download size={15} /></button>
              <button type="button" className="report-play-button" onClick={() => onReplay(report)} disabled={report.replay.length === 0}><CirclePlay size={15} /> REPLAY</button>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
