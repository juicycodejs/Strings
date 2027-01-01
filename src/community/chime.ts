import { useEffect } from "react";

let sound: AudioContext | null = null;
/** Browsers only allow sound after a tap, so this has to run in one. */
const allow = () => { try { sound ??= new AudioContext(); void sound.resume(); } catch { /* No sound on this device. */ } };

/** Two soft notes. Loud enough to notice, and nothing like an alarm. */
function ring(): void {
  if (!sound || sound.state !== "running") return;
  for (const [i, pitch] of [523.25, 659.25].entries()) {
    const at = sound.currentTime + i * 0.22;
    const note = sound.createOscillator();
    const level = sound.createGain();
    note.frequency.value = pitch;
    level.gain.setValueAtTime(0, at);
    level.gain.linearRampToValueAtTime(0.16, at + 0.03);
    level.gain.exponentialRampToValueAtTime(0.0001, at + 1.1);
    note.connect(level).connect(sound.destination);
    note.start(at);
    note.stop(at + 1.2);
  }
}

/** Rings, and marks the tab, each time there's something new to look at. */
export function useChime(news: string | null): { allow: () => void } {
  useEffect(() => {
    if (news === null) return;
    ring();
    if ("vibrate" in navigator) navigator.vibrate?.([120, 80, 120]);
    const title = document.title;
    document.title = `(1) ${title.replace(/^\(\d\) /, "")}`;
    return () => { document.title = title; };
  }, [news]);
  return { allow };
}
