export async function renderThumbnail(fileOrImageBitmap, thumbEl = document.getElementById('thumbCanvas')){
  const ctx = thumbEl.getContext('2d');
  let bmp;
  if (fileOrImageBitmap instanceof ImageBitmap) {
    bmp = fileOrImageBitmap;
  } else {
    const file = fileOrImageBitmap;
    const blob = file instanceof Blob ? file : new Blob([file]);
    bmp = await createImageBitmap(blob);
  }
  const tw = thumbEl.width, th = thumbEl.height;
  const scale = Math.min(tw / bmp.width, th / bmp.height);
  const w = Math.floor(bmp.width * scale);
  const h = Math.floor(bmp.height * scale);
  const x = Math.floor((tw - w) / 2);
  const y = Math.floor((th - h) / 2);

  ctx.clearRect(0, 0, tw, th);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(bmp, x, y, w, h);

  ctx.strokeStyle = 'rgba(0,229,255,0.6)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
}