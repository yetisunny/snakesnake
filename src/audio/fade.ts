/** Swells and then dies away to silence, so that nothing clicks at either end. */
export function createFade(
  context: BaseAudioContext,
  volume: number,
  start: number,
  end: number,
  attackSeconds = 0.018,
): GainNode {
  const fade = new GainNode(context, { gain: 0 });
  fade.gain.setValueAtTime(0, start);
  fade.gain.linearRampToValueAtTime(volume, start + attackSeconds);
  fade.gain.exponentialRampToValueAtTime(0.0005, end - 0.01);
  fade.gain.linearRampToValueAtTime(0, end);
  return fade;
}
