// Simple Sobel-based edge highlighter with adjustable threshold + opacity
export function highlightEdges(mainCanvas, { threshold = 70, alpha = 0.35 } = {}){
  const ctx = mainCanvas.getContext('2d', { willReadFrequently: true });
  const { width, height } = mainCanvas;
  if (width === 0 || height === 0) return 0;

  const img = ctx.getImageData(0, 0, width, height);
  const src = img.data;
  const gray = new Uint8ClampedArray(width * height);
  for (let i = 0, j = 0; i < src.length; i += 4, j++) {
    const r = src[i], g = src[i + 1], b = src[i + 2];
    gray[j] = (0.299*r + 0.587*g + 0.114*b) | 0;
  }

  const gxK = [-1,0,1,-2,0,2,-1,0,1];
  const gyK = [-1,-2,-1,0,0,0,1,2,1];
  const mag = new Uint8ClampedArray(width * height);

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      let gx = 0, gy = 0, k = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++, k++) {
          const v = gray[i + dy * width + dx];
          gx += v * gxK[k];
          gy += v * gyK[k];
        }
      }
      const m = Math.hypot(gx, gy) | 0;
      mag[i] = m > threshold ? 255 : 0;
    }
  }

  const overlay = ctx.createImageData(width, height);
  let count = 0;
  for (let i = 0, j = 0; i < overlay.data.length; i += 4, j++) {
    if (mag[j] === 255) {
      overlay.data[i]     = 0;   // R
      overlay.data[i + 1] = 229; // G
      overlay.data[i + 2] = 255; // B
      overlay.data[i + 3] = Math.round(255 * alpha);
      count++;
    }
  }
  ctx.putImageData(overlay, 0, 0);
  return count / (width*height);
}
