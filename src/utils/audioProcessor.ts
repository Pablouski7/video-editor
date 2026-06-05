// Web Audio API manager for mixing multiple audio channels and video audio tracks

class AudioProcessor {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sources: Map<string, MediaElementAudioSourceNode> = new Map();
  private gainNodes: Map<string, GainNode> = new Map();
  private exportDest: MediaStreamAudioDestinationNode | null = null;

  init() {
    if (this.ctx) return;
    // Create AudioContext on user interaction
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AudioContextClass();
    this.masterGain = this.ctx.createGain();
    this.masterGain.connect(this.ctx.destination);
  }

  getExportDestination() {
    this.init();
    if (!this.ctx || !this.masterGain) return null;
    if (!this.exportDest) {
      this.exportDest = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this.exportDest);
    }
    return this.exportDest;
  }


  getAudioContext() {
    this.init();
    return this.ctx;
  }

  connectElement(id: string, element: HTMLMediaElement) {
    this.init();
    if (!this.ctx || !this.masterGain) return;

    // If already connected, do not reconnect
    if (this.sources.has(id)) {
      return this.gainNodes.get(id);
    }

    try {
      const source = this.ctx.createMediaElementSource(element);
      const gainNode = this.ctx.createGain();
      
      source.connect(gainNode);
      gainNode.connect(this.masterGain);
      
      this.sources.set(id, source);
      this.gainNodes.set(id, gainNode);
      
      return gainNode;
    } catch (e) {
      console.warn("Failed to connect audio element to Web Audio API, falling back to native controls:", e);
      return null;
    }
  }

  setVolume(id: string, volume: number) {
    const gainNode = this.gainNodes.get(id);
    if (gainNode && this.ctx) {
      gainNode.gain.setValueAtTime(volume, this.ctx.currentTime);
    }
  }

  setMasterVolume(volume: number) {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(volume, this.ctx.currentTime);
    }
  }

  applyFade(id: string, type: 'in' | 'out', duration: number, timelineTime: number, currentTime: number) {
    const gainNode = this.gainNodes.get(id);
    if (!gainNode || !this.ctx) return;

    const audioTime = this.ctx.currentTime;
    const timeRemaining = timelineTime - currentTime;
    
    if (type === 'in') {
      gainNode.gain.setValueAtTime(0, audioTime);
      gainNode.gain.linearRampToValueAtTime(1, audioTime + duration);
    } else if (type === 'out') {
      // Set to 1, then fade to 0 in duration seconds before clip end
      gainNode.gain.setValueAtTime(1, audioTime + Math.max(0, timeRemaining - duration));
      gainNode.gain.linearRampToValueAtTime(0, audioTime + timeRemaining);
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend();
    }
  }

  destroy() {
    this.sources.clear();
    this.gainNodes.clear();
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
    }
  }
}

export const audioProcessor = new AudioProcessor();
