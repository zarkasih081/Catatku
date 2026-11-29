export type AmbientTrackId = 'off' | 'rain' | 'brown' | 'breeze';

export interface AmbientTrackOption {
  id: AmbientTrackId;
  label: string;
  description: string;
}

export const AMBIENT_TRACKS: AmbientTrackOption[] = [
  { id: 'off', label: 'Mati', description: 'Tanpa suara latar' },
  { id: 'rain', label: 'Hujan Lembut', description: 'Rintik hujan halus untuk fokus' },
  { id: 'brown', label: 'Derau Hangat', description: 'Suara frekuensi rendah yang menenangkan' },
  { id: 'breeze', label: 'Angin Tenang', description: 'Hembusan lembut yang stabil' },
];

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private filterNodes: BiquadFilterNode[] = [];
  private lfoOsc: OscillatorNode | null = null;
  private lfoGain: GainNode | null = null;
  private currentTrack: AmbientTrackId = 'off';
  private volume = 0.25;
  private stopTimerId: number | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, type: 'pink' | 'brown'): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const seconds = 4;
    const length = sampleRate * seconds;
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      if (type === 'brown') {
        let lastOut = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = Math.max(-1, Math.min(1, lastOut * 3.2));
        }
      } else {
        // Paul Kellet's pink noise approximation
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        let b3 = 0;
        let b4 = 0;
        let b5 = 0;
        let b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.969 * b2 + white * 0.153852;
          b3 = 0.8665 * b3 + white * 0.3104856;
          b4 = 0.55 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.016898;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
          b6 = white * 0.115926;
        }
      }
    }
    return buffer;
  }

  private stopCurrentNodes() {
    if (this.activeSource) {
      try {
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Already stopped
      }
      this.activeSource = null;
    }
    if (this.lfoOsc) {
      try {
        this.lfoOsc.stop();
        this.lfoOsc.disconnect();
      } catch {
        // Already stopped
      }
      this.lfoOsc = null;
    }
    if (this.lfoGain) {
      this.lfoGain.disconnect();
      this.lfoGain = null;
    }
    for (const node of this.filterNodes) {
      node.disconnect();
    }
    this.filterNodes = [];
  }

  public setTrack(track: AmbientTrackId, volume: number) {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.stopTimerId !== null) {
      window.clearTimeout(this.stopTimerId);
      this.stopTimerId = null;
    }

    if (track === 'off') {
      this.currentTrack = 'off';
      if (this.ctx && this.masterGain) {
        this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
      }
      this.stopTimerId = window.setTimeout(() => {
        this.stopTimerId = null;
        if (this.currentTrack === 'off') {
          this.stopCurrentNodes();
          if (this.ctx && this.ctx.state === 'running') {
            void this.ctx.suspend().catch(() => undefined);
          }
        }
      }, 320);
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    this.stopCurrentNodes();
    this.currentTrack = track;

    const source = ctx.createBufferSource();
    source.buffer = this.createNoiseBuffer(ctx, track === 'brown' ? 'brown' : 'pink');
    source.loop = true;

    let lastNode: AudioNode = source;

    if (track === 'rain') {
      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 320;
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 2600;
      lastNode.connect(highpass);
      highpass.connect(lowpass);
      this.filterNodes.push(highpass, lowpass);
      lastNode = lowpass;
    } else if (track === 'brown') {
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 460;
      lastNode.connect(lowpass);
      this.filterNodes.push(lowpass);
      lastNode = lowpass;
    } else if (track === 'breeze') {
      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.value = 520;
      bandpass.Q.value = 0.8;
      lastNode.connect(bandpass);
      this.filterNodes.push(bandpass);

      // Gentle slow modulation of wind frequency
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.14;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(bandpass.frequency);
      lfo.start();
      this.lfoOsc = lfo;
      this.lfoGain = lfoGain;
      lastNode = bandpass;
    }

    lastNode.connect(this.masterGain);
    source.start();
    this.activeSource = source;

    const scaled = this.volume * (track === 'brown' ? 0.55 : 0.4);
    this.masterGain.gain.setTargetAtTime(scaled, ctx.currentTime, 0.25);
  }

  public setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.ctx && this.masterGain && this.currentTrack !== 'off') {
      const scaled = this.volume * (this.currentTrack === 'brown' ? 0.55 : 0.4);
      this.masterGain.gain.setTargetAtTime(scaled, this.ctx.currentTime, 0.1);
    }
  }

  public stop() {
    this.setTrack('off', this.volume);
  }
}

export const ambientAudio = new AmbientAudioEngine();
