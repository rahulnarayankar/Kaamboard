export const messageToneChoices = [
  { id: "none", label: "Silent" },
  { id: "chime", label: "Chime" },
  { id: "ding", label: "Ding" },
  { id: "pop", label: "Pop" },
] as const;

export function playMessageTone(tone: string) {
  if (tone === "none" || typeof window === "undefined") {
    return;
  }

  const context = new AudioContext();
  const now = context.currentTime;
  const notes =
    tone === "ding"
      ? [
          [880, 0, 0.55, 0.08],
          [1320, 0, 0.28, 0.04],
          [1760, 0, 0.16, 0.025],
        ]
      : tone === "pop"
        ? [[520, 0, 0.09, 0.07]]
        : [
            [660, 0, 0.12, 0.07],
            [880, 0.13, 0.16, 0.07],
          ];

  for (const [frequency, offset, duration, peak] of notes) {
    const gain = context.createGain();
    const oscillator = context.createOscillator();
    gain.connect(context.destination);
    oscillator.connect(gain);
    oscillator.type = "sine";
    const start = now + offset;
    oscillator.frequency.setValueAtTime(frequency * 1.03, start);
    oscillator.frequency.exponentialRampToValueAtTime(frequency, start + 0.08);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }

  window.setTimeout(() => void context.close(), 700);
}
