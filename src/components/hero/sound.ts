import { IMPACT_AT, SHOT_AT } from "./config";

/**
 * Two quiet synthesised sounds: the launch and the impact. Nothing is
 * downloaded. Create it from a click, or browsers keep it silent.
 */
export function createSound() {
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = 0.35;
  master.connect(context.destination);

  const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  /** Quick rise, long fall. */
  const envelope = (peak: number, attack: number, length: number) => {
    const now = context.currentTime;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    gain.connect(master);
    return gain;
  };
  const thump = (from: number, to: number, peak: number, length: number) => {
    const now = context.currentTime;
    const tone = context.createOscillator();
    tone.frequency.setValueAtTime(from, now);
    tone.frequency.exponentialRampToValueAtTime(to, now + length * 0.6);
    tone.connect(envelope(peak, 0.008, length));
    tone.start(now);
    tone.stop(now + length);
  };
  const air = (type: BiquadFilterType, from: number, to: number, peak: number, attack: number, length: number) => {
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(from, now);
    filter.frequency.exponentialRampToValueAtTime(to, now + length);
    source.connect(filter).connect(envelope(peak, attack, length));
    source.start(now);
    source.stop(now + length);
  };

  let last: number | null = null;
  return {
    /** Same progress value as the picture. Sounds only play forwards. */
    update(p: number) {
      const crossed = (at: number) => last !== null && last < at && p >= at;
      const shot = crossed(SHOT_AT);
      const impact = crossed(IMPACT_AT);
      last = p;
      if (impact) {
        thump(170, 48, 0.8, 0.4);
        air("highpass", 2600, 900, 0.35, 0.004, 0.22);
      } else if (shot) {
        thump(95, 34, 0.9, 0.6);
        air("bandpass", 1500, 220, 0.5, 0.05, 1.1);
      }
    },
    dispose() {
      void context.close();
    },
  };
}
