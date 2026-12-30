import { placement, type Config, type Output, type View } from './model.ts';
import type { Remote, Meter } from './remote.ts';

type Bridge = Pick<Remote, 'online' | 'db' | 'mode' | 'meter' | 'adjust' | 'toggle'>;

// CueMix reports activity before attenuation (0..100), not dBFS. This is the
// provisional curve from physical-remote, calibrated only on Phones #2.
export function fraction(percent: number, gain: number, ceiling: number) {
  if (percent === 0 || gain <= -100) return 0;
  const db = Math.min(0, 10 - (254 - percent * 2.54) / 2) + gain;
  return Math.min(1, Math.max(0, (db + 60) / (60 + ceiling)));
}

export class Deck {
  config: Config;
  output: Output;
  layout: ReturnType<typeof placement>;
  private bridge: Bridge;
  private repeatTimer?: NodeJS.Timeout;
  private muteCue?: { target: boolean; requestedAt: number; shownAt?: number };
  private peaks: Meter = [0, 0];
  private until: Meter = [0, 0];
  private lastFrame = 0;
  private samples: { time: number; levels: Meter }[] = [];

  constructor(bridge: Bridge, config: Config, output?: Output) {
    this.bridge = bridge;
    this.config = config;
    this.layout = placement(config);
    this.output = output && config.enabled.includes(output) ? output : config.enabled[0];
  }
  configure(config: Config) {
    this.cancel();
    this.clearPeaks();
    this.config = config;
    this.layout = placement(config);
    if (!config.enabled.includes(this.output)) this.output = config.enabled[0];
  }
  release() {
    clearTimeout(this.repeatTimer);
  }
  cancel() {
    this.release();
    this.muteCue = undefined;
  }
  press(index: number, now = performance.now()) {
    this.release();
    const role = this.layout.roles[index];
    const { enabled, step, repeat } = this.config;
    const output = this.output;
    if (role === 'mute' && this.layout.readout.includes(index)) {
      const current = this.bridge.mode(output, 'mute');
      if (current === null) return false;
      // toggle() can synchronously publish the pending (unknown) mode.
      const previous = this.muteCue;
      this.muteCue = { target: !current, requestedAt: now };
      if (this.bridge.toggle(output, 'mute')) return true;
      this.muteCue = previous;
      return false;
    }
    this.muteCue = undefined;
    if (role === 'next' || role === 'previous') {
      const delta = role === 'next' ? 1 : -1;
      this.output = enabled[(enabled.indexOf(output) + delta + enabled.length) % enabled.length];
      this.clearPeaks();
      return true;
    }
    if (role === 'mute' || role === 'mono') return this.bridge.toggle(output, role);
    if (role !== 'up' && role !== 'down') return true;
    const amount = role === 'up' ? step : -step;
    if (!this.bridge.adjust(output, amount)) return false;
    if (repeat) {
      // Even if a key-up is lost, a single press cannot run all the way to 0 dB.
      let remaining = (amount > 0 ? 6 : 30) - step;
      const tick = () => {
        if (remaining < step || this.output !== output || !this.bridge.adjust(output, amount)) return;
        remaining -= step;
        if (remaining >= step) this.repeatTimer = setTimeout(tick, 175);
      };
      this.repeatTimer = setTimeout(tick, 470);
    }
    return true;
  }
  private clearPeaks() {
    this.peaks = [0, 0];
    this.until = [0, 0];
    this.lastFrame = 0;
    this.samples = [];
  }
  // Only retain actual measurements; SDK events can arrive much faster than
  // the meter clock. Quantize to 80 ms, without filling holes after sleep.
  private history(now: number, levels: Meter): NonNullable<View['history']> {
    const time = Math.floor(now / 80);
    if (this.samples.at(-1)?.time === time) this.samples.pop();
    this.samples.push({ time, levels });
    while (this.samples[0].time < time - 50) this.samples.shift();
    const out: NonNullable<View['history']> = [Array(51).fill(null), Array(51).fill(null)];
    for (const sample of this.samples) {
      const pos = 50 + sample.time - time;
      out[0][pos] = sample.levels[0];
      out[1][pos] = sample.levels[1];
    }
    return out;
  }
  private muteFeedback(now: number, mute: boolean | null): View['muteFeedback'] {
    const cue = this.muteCue;
    if (!cue) return;
    if (cue.shownAt === undefined && now - cue.requestedAt < 3000) {
      // Retain the old image for a brief round trip, not a spurious “MUTE ?” frame.
      if (mute === null) return now - cue.requestedAt < 150 ? 'waiting' : undefined;
      if (mute === cue.target) cue.shownAt = now;
    }
    // Only the matching published state starts the clock, not the command reply.
    if (cue.shownAt !== undefined && mute === cue.target && now - cue.shownAt < 500) return 'speaker';
    this.muteCue = undefined;
  }
  view(now: number): View {
    const { bridge, output, config } = this;
    const db = bridge.db(output);
    const mute = bridge.mode(output, 'mute');
    const view: View = { output, online: bridge.online, db, mute, mono: bridge.mode(output, 'mono'), levels: null, peaks: null };
    if (!bridge.online) this.muteCue = undefined;
    if (this.muteCue) view.muteFeedback = this.muteFeedback(now, mute);
    const meter = bridge.meter(output);
    const gain = config.source === 'pre' ? 0 : db;
    if (!meter || gain === null || output.startsWith('line')) {
      this.clearPeaks();
      return view;
    }
    const levels: Meter = [0, 0];
    const muted = config.source === 'post' && mute === true;
    for (const channel of [0, 1]) {
      const level = muted ? 0 : fraction(meter[channel], gain, config.ceiling);
      levels[channel] = level;
      if (muted || !config.hold || level >= this.peaks[channel]) {
        this.peaks[channel] = level;
        this.until[channel] = now + config.hold;
      } else if (now > this.until[channel]) {
        const elapsed = now - Math.max(this.lastFrame, this.until[channel]);
        this.peaks[channel] = Math.max(level, this.peaks[channel] - elapsed * .00052);
      }
    }
    this.lastFrame = now;
    if (config.style === 'liquid') view.time = Math.floor(now / 80) * .08;
    if (config.style === 'orbit' || config.style === 'trace' || config.style === 'wake') {
      view.history = this.history(now, levels);
    }
    return { ...view, levels, peaks: [...this.peaks] };
  }
}
