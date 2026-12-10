import { BuzzerSoundType } from "./articulate-room";

// Persistent shared AudioContext singleton to eliminate cold-start OS hardware delay
let sharedAudioCtx: AudioContext | null = null;

// ─── Global Sound Preference ─────────────────────────────────────────────────
const SOUND_STORAGE_KEY = "fey-sound-enabled";
let cachedSoundEnabled: boolean | null = null;
const soundListeners = new Set<(enabled: boolean) => void>();

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  if (cachedSoundEnabled !== null) return cachedSoundEnabled;
  try {
    const raw = window.localStorage.getItem(SOUND_STORAGE_KEY);
    cachedSoundEnabled = raw === null ? true : raw === "true";
  } catch {
    cachedSoundEnabled = true;
  }
  return cachedSoundEnabled;
}

export function setSoundEnabled(enabled: boolean): void {
  cachedSoundEnabled = enabled;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(SOUND_STORAGE_KEY, String(enabled));
    } catch {
      // Ignore storage restrictions
    }
  }
  soundListeners.forEach((fn) => fn(enabled));
}

export function subscribeSoundEnabled(listener: (enabled: boolean) => void): () => void {
  soundListeners.add(listener);
  return () => {
    soundListeners.delete(listener);
  };
}

export function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
    try {
      sharedAudioCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  return sharedAudioCtx;
}

/**
 * Pre-warms and resumes the shared audio context upon user touch/click/key interaction
 * so that when the timer expires, audio output is instantaneous (< 2ms latency).
 */
export function warmUpAudio() {
  if (typeof window === "undefined") return;
  const ctx = getAudioContext();
  if (ctx && ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
}

// Automatically attach one-time user interaction listeners to pre-warm the audio engine
if (typeof window !== "undefined") {
  const unlockEvents = ["pointerdown", "touchstart", "click", "keydown"];
  const handleUserInteraction = () => {
    warmUpAudio();
    if (sharedAudioCtx && sharedAudioCtx.state === "running") {
      unlockEvents.forEach((evt) => window.removeEventListener(evt, handleUserInteraction));
    }
  };
  unlockEvents.forEach((evt) => {
    window.addEventListener(evt, handleUserInteraction, { passive: true, capture: true });
  });
}

// ─── Semantic Fey Sound Palette ──────────────────────────────────────────────
// Warm C-major-9 / pentatonic acoustic palette: soft envelopes + low-pass filtering
// to match Fey's classical, tactile editorial identity without arcade harshness.

export type SoundEffect =
  | "correct"
  | "wrong"
  | "tick"
  | "spinTick"
  | "spinLand"
  | "pass"
  | "complete"
  | "victory"
  | "claim"
  | "micStart"
  | "micStop"
  | "stamp"
  | "click";

export interface PlaySfxOptions {
  /** Streak / combo count (1-based) to gently step pitch upward on consecutive hits */
  combo?: number;
  /** Play even if muted (e.g., audio preview) */
  force?: boolean;
}

// Pentatonic ladder (C5, D5, E5, G5, A5, C6) for pleasant streak pitch escalation
const COMBO_SEMITONE_STEPS = [0, 2, 4, 7, 9, 12];

function scheduleWarmNote(
  ctx: AudioContext,
  opts: {
    freq: number;
    endFreq?: number;
    startTime: number;
    duration: number;
    gain: number;
    type?: OscillatorType;
    filterFreq?: number;
    attack?: number;
  }
) {
  const {
    freq,
    endFreq,
    startTime,
    duration,
    gain: peakGain,
    type = "sine",
    filterFreq = 2600,
    attack = 0.008,
  } = opts;

  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gainNode = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  if (endFreq && endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + duration);
  }

  filter.type = "lowpass";
  filter.frequency.setValueAtTime(filterFreq, startTime);
  filter.Q.setValueAtTime(0.7, startTime);

  gainNode.gain.setValueAtTime(0.0001, startTime);
  gainNode.gain.linearRampToValueAtTime(peakGain, startTime + attack);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(filter);
  filter.connect(gainNode);
  gainNode.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

/**
 * Plays a curated, brand-aligned Fey sound effect via Web Audio synthesis.
 * Automatically respects the global mute preference.
 */
export function playSfx(effect: SoundEffect, options?: PlaySfxOptions): void {
  if (typeof window === "undefined") return;
  if (!options?.force && !isSoundEnabled()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const run = () => {
      const now = ctx.currentTime;

      switch (effect) {
        case "correct": {
          // Warm two-note ascending marimba/bell chime; gently steps up with combo
          const comboIdx = Math.max(0, Math.min((options?.combo ?? 1) - 1, COMBO_SEMITONE_STEPS.length - 1));
          const mult = Math.pow(2, COMBO_SEMITONE_STEPS[comboIdx] / 12);
          const root = 523.25 * mult; // C5 base
          const third = 659.25 * mult; // E5 base

          scheduleWarmNote(ctx, { freq: root, startTime: now, duration: 0.14, gain: 0.15, type: "triangle", filterFreq: 2200 });
          scheduleWarmNote(ctx, { freq: third, startTime: now + 0.065, duration: 0.24, gain: 0.16, type: "sine", filterFreq: 2800 });
          scheduleWarmNote(ctx, { freq: third * 2, startTime: now + 0.065, duration: 0.18, gain: 0.04, type: "sine", filterFreq: 3200 });
          break;
        }

        case "wrong": {
          // Soft, low muted wooden thud — clear feedback without arcade harshness
          scheduleWarmNote(ctx, {
            freq: 210,
            endFreq: 148,
            startTime: now,
            duration: 0.16,
            gain: 0.18,
            type: "triangle",
            filterFreq: 520,
            attack: 0.005,
          });
          scheduleWarmNote(ctx, {
            freq: 155,
            endFreq: 118,
            startTime: now + 0.045,
            duration: 0.17,
            gain: 0.12,
            type: "sine",
            filterFreq: 400,
            attack: 0.006,
          });
          break;
        }

        case "tick": {
          // Subtle wooden metronome tick for countdown urgency
          scheduleWarmNote(ctx, {
            freq: 980,
            endFreq: 680,
            startTime: now,
            duration: 0.042,
            gain: 0.09,
            type: "triangle",
            filterFreq: 1600,
            attack: 0.002,
          });
          break;
        }

        case "spinTick": {
          // Tactile wooden peg click for spinner deceleration
          scheduleWarmNote(ctx, {
            freq: 720,
            endFreq: 420,
            startTime: now,
            duration: 0.03,
            gain: 0.08,
            type: "triangle",
            filterFreq: 1400,
            attack: 0.002,
          });
          break;
        }

        case "spinLand": {
          // Warm resonant lock-in chord (G4 + D5 + B5)
          const notes = [392.0, 587.33, 987.77];
          notes.forEach((freq, idx) => {
            scheduleWarmNote(ctx, {
              freq,
              startTime: now + idx * 0.04,
              duration: 0.42,
              gain: idx === 2 ? 0.08 : 0.13,
              type: idx === 0 ? "triangle" : "sine",
              filterFreq: 2600,
            });
          });
          break;
        }

        case "pass": {
          // Soft paper-swipe / muted descending tap for skipping a card
          scheduleWarmNote(ctx, {
            freq: 420,
            endFreq: 290,
            startTime: now,
            duration: 0.09,
            gain: 0.11,
            type: "sine",
            filterFreq: 1100,
            attack: 0.004,
          });
          break;
        }

        case "complete": {
          // Uplifting 3-note editorial arpeggio (C5 → E5 → G5)
          const chord = [523.25, 659.25, 783.99];
          chord.forEach((freq, idx) => {
            scheduleWarmNote(ctx, {
              freq,
              startTime: now + idx * 0.085,
              duration: 0.36,
              gain: 0.14,
              type: "sine",
              filterFreq: 2800,
            });
          });
          break;
        }

        case "victory": {
          // Celebratory 4-note warm brass/bell fanfare (C5 → E5 → G5 → C6)
          const fanfare = [
            { freq: 523.25, t: 0, dur: 0.24, gain: 0.14 },
            { freq: 659.25, t: 0.09, dur: 0.26, gain: 0.14 },
            { freq: 783.99, t: 0.18, dur: 0.3, gain: 0.15 },
            { freq: 1046.5, t: 0.28, dur: 0.65, gain: 0.17 },
          ];
          fanfare.forEach(({ freq, t, dur, gain }) => {
            scheduleWarmNote(ctx, {
              freq,
              startTime: now + t,
              duration: dur,
              gain,
              type: "triangle",
              filterFreq: 2800,
            });
            scheduleWarmNote(ctx, {
              freq: freq * 1.5,
              startTime: now + t,
              duration: dur * 0.75,
              gain: gain * 0.22,
              type: "sine",
              filterFreq: 3400,
            });
          });
          break;
        }

        case "claim": {
          // Crisp antique-gold bell chime for XP / Daily Vow claims
          scheduleWarmNote(ctx, { freq: 659.25, startTime: now, duration: 0.22, gain: 0.13, type: "sine", filterFreq: 3000 });
          scheduleWarmNote(ctx, { freq: 987.77, startTime: now + 0.075, duration: 0.42, gain: 0.14, type: "sine", filterFreq: 3200 });
          break;
        }

        case "micStart": {
          // Gentle studio two-tone ascending cue (G4 → C5) played before capture starts
          scheduleWarmNote(ctx, { freq: 392.0, startTime: now, duration: 0.085, gain: 0.11, type: "sine", filterFreq: 2000, attack: 0.004 });
          scheduleWarmNote(ctx, { freq: 523.25, startTime: now + 0.06, duration: 0.11, gain: 0.12, type: "sine", filterFreq: 2400, attack: 0.004 });
          break;
        }

        case "micStop": {
          // Gentle studio two-tone descending cue (C5 → G4) played after capture stops
          scheduleWarmNote(ctx, { freq: 523.25, startTime: now, duration: 0.085, gain: 0.11, type: "sine", filterFreq: 2200, attack: 0.004 });
          scheduleWarmNote(ctx, { freq: 392.0, startTime: now + 0.06, duration: 0.14, gain: 0.11, type: "sine", filterFreq: 1800, attack: 0.004 });
          break;
        }

        case "stamp": {
          // Crisp parchment seal / proof-card export confirmation (warm low thump + brass harmonic)
          scheduleWarmNote(ctx, {
            freq: 260,
            endFreq: 180,
            startTime: now,
            duration: 0.075,
            gain: 0.14,
            type: "triangle",
            filterFreq: 750,
            attack: 0.003,
          });
          scheduleWarmNote(ctx, {
            freq: 783.99,
            startTime: now + 0.035,
            duration: 0.24,
            gain: 0.1,
            type: "sine",
            filterFreq: 2600,
            attack: 0.004,
          });
          break;
        }

        case "click": {
          // Ultra-subtle tactile tap (e.g., when enabling sound)
          scheduleWarmNote(ctx, {
            freq: 620,
            endFreq: 740,
            startTime: now,
            duration: 0.055,
            gain: 0.09,
            type: "sine",
            filterFreq: 1800,
            attack: 0.003,
          });
          break;
        }
      }
    };

    if (ctx.state === "suspended") {
      ctx.resume().then(run).catch(run);
    } else {
      run();
    }
  } catch {
    // Ignore audio restrictions gracefully
  }
}

/**
 * Lightweight browser AudioContext tone generator for quiz and game feedback.
 */
export function playAudioTone(
  frequency: number = 440,
  type: OscillatorType = "sine",
  durationSeconds: number = 0.15
) {
  if (typeof window === "undefined" || !isSoundEnabled()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const play = () => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(frequency, now);

      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSeconds);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + durationSeconds);
    };

    if (ctx.state === "suspended") {
      ctx.resume().then(play).catch(play);
    } else {
      play();
    }
  } catch {
    // Ignore audio restrictions gracefully
  }
}

/**
 * Synthesizes a customizable buzzer sound effect using the Web Audio API with zero asset downloads.
 * Plays across all active participants when the round timer reaches 0 with zero cold-start delay.
 *
 * Supported sound types:
 * - "classic": Vintage electric board-game dual-sawtooth vibrating buzz
 * - "airhorn": Hype triple-blast DJ stadium party horn
 * - "bell": Boxing round triple metallic bell ding
 * - "gong": Deep cinematic bronze temple gong strike
 * - "arcade": Retro 8-bit downward chiptune game over zap
 */
export function playBuzzerSound(soundType: BuzzerSoundType = "classic") {
  if (typeof window === "undefined" || !isSoundEnabled()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const executeSound = () => {
      const now = ctx.currentTime;

      if (soundType === "airhorn") {
        // Triple blast DJ airhorn (short, short, long blast)
        const blasts = [
          { start: 0, duration: 0.13 },
          { start: 0.17, duration: 0.13 },
          { start: 0.34, duration: 0.38 },
        ];

        blasts.forEach(({ start, duration }) => {
          const t = now + start;
          const osc1 = ctx.createOscillator();
          const osc2 = ctx.createOscillator();
          const osc3 = ctx.createOscillator();
          const blastGain = ctx.createGain();

          osc1.type = "sawtooth";
          osc1.frequency.setValueAtTime(466, t);
          osc1.frequency.exponentialRampToValueAtTime(480, t + 0.04);
          osc1.frequency.setValueAtTime(466, t + duration);

          osc2.type = "sawtooth";
          osc2.frequency.setValueAtTime(349, t);
          osc2.frequency.exponentialRampToValueAtTime(359, t + 0.04);
          osc2.frequency.setValueAtTime(349, t + duration);

          osc3.type = "square";
          osc3.frequency.setValueAtTime(932, t);

          blastGain.gain.setValueAtTime(0.01, t);
          blastGain.gain.linearRampToValueAtTime(0.28, t + 0.02);
          blastGain.gain.setValueAtTime(0.28, t + duration - 0.03);
          blastGain.gain.linearRampToValueAtTime(0.001, t + duration);

          const filter = ctx.createBiquadFilter();
          filter.type = "bandpass";
          filter.frequency.setValueAtTime(700, t);
          filter.Q.setValueAtTime(1.2, t);

          osc1.connect(blastGain);
          osc2.connect(blastGain);
          osc3.connect(blastGain);
          blastGain.connect(filter);
          filter.connect(ctx.destination);

          osc1.start(t);
          osc2.start(t);
          osc3.start(t);
          osc1.stop(t + duration);
          osc2.stop(t + duration);
          osc3.stop(t + duration);
        });

        try {
          navigator.vibrate?.([100, 50, 100, 50, 250]);
        } catch {}
        return;
      }

      if (soundType === "bell") {
        // Triple crisp boxing round championship bell
        const dings = [0, 0.22, 0.44];
        dings.forEach((offset) => {
          const t = now + offset;
          const freqs = [880, 1760, 2480];
          freqs.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, t);

            const vol = idx === 0 ? 0.32 : 0.14 / (idx + 1);
            gain.gain.setValueAtTime(vol, t);
            gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);

            osc.connect(gain);
            gain.connect(ctx.destination);

            osc.start(t);
            osc.stop(t + 0.38);
          });
        });

        try {
          navigator.vibrate?.([80, 120, 80, 120, 100]);
        } catch {}
        return;
      }

      if (soundType === "gong") {
        // Deep resonant bronze temple gong
        const duration = 1.4;
        const gongFreqs = [110, 165, 220, 335];

        gongFreqs.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = idx === 0 ? "sawtooth" : "sine";
          osc.frequency.setValueAtTime(freq, now);
          osc.frequency.exponentialRampToValueAtTime(freq * 0.98, now + duration);

          const filter = ctx.createBiquadFilter();
          filter.type = "lowpass";
          filter.frequency.setValueAtTime(320 + idx * 80, now);

          const vol = idx === 0 ? 0.35 : 0.18;
          gain.gain.setValueAtTime(0.01, now);
          gain.gain.linearRampToValueAtTime(vol, now + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

          osc.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);

          osc.start(now);
          osc.stop(now + duration);
        });

        try {
          navigator.vibrate?.([400]);
        } catch {}
        return;
      }

      if (soundType === "arcade") {
        // 8-bit retro arcade downward timeout zap
        const notes = [
          { freq: 659, dur: 0.07 },
          { freq: 523, dur: 0.07 },
          { freq: 415, dur: 0.07 },
          { freq: 311, dur: 0.07 },
          { freq: 220, dur: 0.09 },
          { freq: 110, dur: 0.22 },
        ];

        let elapsed = 0;
        notes.forEach(({ freq, dur }, i) => {
          const t = now + elapsed;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();

          osc.type = "square";
          osc.frequency.setValueAtTime(freq, t);
          if (i === notes.length - 1) {
            osc.frequency.exponentialRampToValueAtTime(55, t + dur);
          }

          gain.gain.setValueAtTime(0.25, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

          osc.connect(gain);
          gain.connect(ctx.destination);

          osc.start(t);
          osc.stop(t + dur);

          elapsed += dur;
        });

        try {
          navigator.vibrate?.([90, 40, 90, 40, 160]);
        } catch {}
        return;
      }

      // Default "classic" board-game physical buzzer
      const duration = 0.65;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = "sawtooth";
      osc1.frequency.setValueAtTime(135, now);
      osc1.frequency.linearRampToValueAtTime(120, now + duration);

      osc2.type = "sawtooth";
      osc2.frequency.setValueAtTime(142, now);
      osc2.frequency.linearRampToValueAtTime(127, now + duration);

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(800, now);

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.35, now + 0.03);
      gain.gain.setValueAtTime(0.35, now + duration - 0.08);
      gain.gain.linearRampToValueAtTime(0.001, now + duration);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(filter);
      filter.connect(ctx.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + duration);
      osc2.stop(now + duration);

      try {
        navigator.vibrate?.([200, 80, 250]);
      } catch {}
    };

    if (ctx.state === "suspended") {
      ctx.resume().then(executeSound).catch(executeSound);
    } else {
      executeSound();
    }
  } catch {
    // Autoplay restrictions or unsupported environment fail gracefully
  }
}
