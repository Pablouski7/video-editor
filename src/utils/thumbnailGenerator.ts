export async function generateThumbnails(
  file: File,
  count: number = 8
): Promise<string[]> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.src = url;
    video.muted = true;
    video.preload = 'metadata';

    const thumbnails: string[] = [];
    let currentIndex = 0;

    const canvas = document.createElement('canvas');
    canvas.width = 80;
    canvas.height = 45;
    const ctx = canvas.getContext('2d')!;

    const captureFrame = () => {
      if (currentIndex >= count) {
        URL.revokeObjectURL(url);
        video.remove();
        resolve(thumbnails);
        return;
      }

      const time = (currentIndex / count) * video.duration;
      video.currentTime = time;
    };

    video.onseeked = () => {
      try {
        ctx.drawImage(video, 0, 0, 80, 45);
        thumbnails.push(canvas.toDataURL('image/jpeg', 0.5));
      } catch {
        thumbnails.push(''); // frame fallido
      }
      currentIndex++;
      captureFrame();
    };

    video.onloadedmetadata = () => {
      captureFrame();
    };

    video.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(thumbnails);
    };
  });
}
