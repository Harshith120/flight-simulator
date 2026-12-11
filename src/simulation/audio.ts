export type WarningTone = 'none' | 'stall' | 'fuel' | 'crash'

export class FlightAudio {
  private context: AudioContext | null = null
  private engine: OscillatorNode | null = null
  private engineGain: GainNode | null = null
  private warning: OscillatorNode | null = null
  private warningGain: GainNode | null = null

  async enable(): Promise<void> {
    if (this.context) {
      if (this.context.state === 'suspended') await this.context.resume()
      return
    }

    if (!window.AudioContext) throw new Error('Web Audio is not supported in this browser.')
    const context = new window.AudioContext()
    const engine = context.createOscillator()
    const engineGain = context.createGain()
    const warning = context.createOscillator()
    const warningGain = context.createGain()

    engine.type = 'sawtooth'
    engine.frequency.value = 72
    engineGain.gain.value = 0
    warning.type = 'square'
    warning.frequency.value = 760
    warningGain.gain.value = 0
    engine.connect(engineGain).connect(context.destination)
    warning.connect(warningGain).connect(context.destination)
    engine.start()
    warning.start()
    this.context = context
    this.engine = engine
    this.engineGain = engineGain
    this.warning = warning
    this.warningGain = warningGain
  }

  updateEngine(enabled: boolean, throttle: number): void {
    if (!this.context || !this.engine || !this.engineGain) return
    this.engine.frequency.setTargetAtTime(65 + throttle * 95, this.context.currentTime, 0.08)
    this.engineGain.gain.setTargetAtTime(enabled ? 0.018 + throttle * 0.035 : 0, this.context.currentTime, 0.12)
  }

  updateWarning(tone: WarningTone): void {
    if (!this.context || !this.warning || !this.warningGain) return
    this.warning.frequency.setTargetAtTime(tone === 'crash' ? 270 : tone === 'fuel' ? 520 : 760, this.context.currentTime, 0.05)
    this.warningGain.gain.setTargetAtTime(tone === 'none' ? 0 : 0.018, this.context.currentTime, 0.06)
  }

  async dispose(): Promise<void> {
    if (!this.context) return
    this.engine?.stop()
    this.warning?.stop()
    await this.context.close()
    this.context = null
    this.engine = null
    this.engineGain = null
    this.warning = null
    this.warningGain = null
  }
}
