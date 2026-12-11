class EmergencyAudioEngine {
  private ctx: AudioContext | null = null;
  private sirenInterval: number | null = null;
  private metronomeInterval: number | null = null;
  private sirenStep = 0;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock() {
    this.getContext();
  }

  public playTone(freq: number, durationMs: number, volume = 0.22, type: OscillatorType = 'sine') {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + durationMs / 1000 + 0.02);
    } catch {
      // Ignore audio autoplay block until user interacts
    }
  }

  public playCountdownBeep(secondsLeft: number) {
    const freq = secondsLeft <= 3 ? 980 : 740;
    this.playTone(freq, 180, 0.25, 'triangle');
  }

  public startSiren() {
    this.stopSiren();
    this.sirenStep = 0;
    const pulse = () => {
      const freq = this.sirenStep % 2 === 0 ? 880 : 660;
      this.playTone(freq, 320, 0.28, 'sawtooth');
      this.sirenStep += 1;
    };
    pulse();
    this.sirenInterval = window.setInterval(pulse, 420);
  }

  public stopSiren() {
    if (this.sirenInterval !== null) {
      window.clearInterval(this.sirenInterval);
      this.sirenInterval = null;
    }
  }

  public startMetronome(bpm = 110, onBeat?: () => void) {
    this.stopMetronome();
    const intervalMs = Math.round(60000 / bpm);
    const beat = () => {
      this.playTone(1120, 75, 0.22, 'square');
      onBeat?.();
    };
    beat();
    this.metronomeInterval = window.setInterval(beat, intervalMs);
  }

  public stopMetronome() {
    if (this.metronomeInterval !== null) {
      window.clearInterval(this.metronomeInterval);
      this.metronomeInterval = null;
    }
  }

  public speakAlert(message: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(message);
      utterance.rate = 0.98;
      utterance.pitch = 1.05;
      utterance.volume = 1.0;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore speech synthesis errors
    }
  }

  public stopSpeech() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public triggerHaptic(pattern: number | number[]) {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore unsupported vibration
      }
    }
  }

  public stopAll() {
    this.stopSiren();
    this.stopMetronome();
    this.stopSpeech();
    this.triggerHaptic(0);
  }
}

export const emergencyAudio = new EmergencyAudioEngine();
