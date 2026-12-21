let audioContext: AudioContext | null = null;

function getAudioContext() {
  if (!audioContext || audioContext.state === "closed") {
    audioContext = new AudioContext();
  }
  if (audioContext.state === "suspended") void audioContext.resume();
  return audioContext;
}

export function playSuccessSound() {
  try {
    const context = getAudioContext();
    const notes = [523.25, 659.25, 783.99];
    const start = context.currentTime + 0.35;
    notes.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      const noteStart = start + index * 0.11;
      gain.gain.setValueAtTime(0.0001, noteStart);
      gain.gain.exponentialRampToValueAtTime(0.18, noteStart + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.2);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(noteStart);
      oscillator.stop(noteStart + 0.22);
    });
  } catch {
    // Abaikan bila browser tidak mengizinkan audio otomatis.
  }
}
