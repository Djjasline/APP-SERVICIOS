// Canvas dimensions clear its pixels, so copy them before resizing.
export function resizeSignatureCanvas(signature, width, height, createCanvas) {
  const canvas = signature?.getCanvas?.();
  if (!canvas || width <= 0 || height <= 0 ||
      (canvas.width === width && canvas.height === height)) return;

  let copy;
  if (!signature.isEmpty()) {
    copy = createCanvas();
    copy.width = canvas.width;
    copy.height = canvas.height;
    copy.getContext("2d").drawImage(canvas, 0, 0);
  }

  let scale = 1;
  if (copy && copy.width && copy.height) {
    // Only shrink if ink would otherwise be clipped, not merely because the
    // old canvas had empty space. This avoids shrinking on every rotation.
    const pixels = copy.getContext("2d").getImageData(0, 0, copy.width, copy.height).data;
    let right = 0;
    let bottom = 0;
    for (let y = 0; y < copy.height; y += 1) {
      for (let x = 0; x < copy.width; x += 1) {
        if (pixels[(y * copy.width + x) * 4 + 3]) {
          right = Math.max(right, x + 1);
          bottom = y + 1;
        }
      }
    }
    scale = Math.min(1, width / (right || 1), height / (bottom || 1));
  }
  canvas.width = width;
  canvas.height = height;
  if (copy && copy.width && copy.height) {
    canvas.getContext("2d").drawImage(copy, 0, 0, copy.width * scale, copy.height * scale);
  }
}
