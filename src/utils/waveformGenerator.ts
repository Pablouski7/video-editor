export async function generateWaveform(
  file: File,
  targetSamples: number = 200
): Promise<Float32Array> {
  const AudioContextClass = (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext);
  const ctx = new AudioContextClass();

  try {
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const channelData = audioBuffer.getChannelData(0); // canal izquierdo

    const blockSize = Math.floor(channelData.length / targetSamples);
    const waveform = new Float32Array(targetSamples);

    for (let i = 0; i < targetSamples; i++) {
      const start = i * blockSize;
      let maxAbs = 0;
      for (let j = 0; j < blockSize; j++) {
        const abs = Math.abs(channelData[start + j] || 0);
        if (abs > maxAbs) maxAbs = abs;
      }
      waveform[i] = maxAbs;
    }

    // Normalizar a [0, 1]
    const maxVal = Math.max(...Array.from(waveform), 0.001);
    return waveform.map(v => v / maxVal);
  } finally {
    ctx.close();
  }
}
