declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}

class SFXPlayer {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        throw new Error('AudioContext not supported in this environment');
      }
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  public play(trigger: string) {
    try {
      const ctx = this.getContext();
      const t = ctx.currentTime;
      const gain = ctx.createGain();
      gain.connect(ctx.destination);

      switch (trigger) {
        case 'keyboard_click': {
          const osc = ctx.createOscillator();
          osc.type = 'square';
          osc.frequency.setValueAtTime(880, t);
          osc.connect(gain);
          gain.gain.setValueAtTime(0, t);
          gain.gain.linearRampToValueAtTime(0.1, t + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
          osc.start(t);
          osc.stop(t + 0.05);
          break;
        }
        case 'desk_upgrade': {
          [440, 554.37, 659.25].forEach((freq) => {
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, t);
            osc.connect(gain);
            osc.start(t);
            osc.stop(t + 0.5);
          });
          gain.gain.setValueAtTime(0, t);
          gain.gain.linearRampToValueAtTime(0.2, t + 0.1);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
          break;
        }
        case 'error_alarm': {
          const osc = ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(200, t);
          osc.frequency.exponentialRampToValueAtTime(50, t + 0.3);
          osc.connect(gain);
          gain.gain.setValueAtTime(0, t);
          gain.gain.linearRampToValueAtTime(0.3, t + 0.05);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
          osc.start(t);
          osc.stop(t + 0.3);
          break;
        }
        case 'paper_rustle': {
          const bufferSize = ctx.sampleRate * 0.1; // 100ms noise
          const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
          const data = buffer.getChannelData(0);
          for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
          }
          const noise = ctx.createBufferSource();
          noise.buffer = buffer;
          
          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(1000, t);
          
          noise.connect(filter);
          filter.connect(gain);
          
          gain.gain.setValueAtTime(0, t);
          gain.gain.linearRampToValueAtTime(0.2, t + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
          noise.start(t);
          break;
        }
      }
    } catch (err) {
      console.warn('[SFXPlayer] playback failed', err);
    }
  }
}

export const sfxPlayer = new SFXPlayer();
