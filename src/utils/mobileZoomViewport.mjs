// When zooming out on mobile, 100vh can cover less than the visual viewport.
// Return null at normal/enlarged zoom so the existing layout remains unchanged.
export function mobileZoomViewportHeight({ width, layoutHeight, visualHeight, scale }) {
  if (!Number.isFinite(width) || width <= 0 || width > 1024 ||
      !Number.isFinite(scale) || scale <= 0 || scale >= 1 ||
      !Number.isFinite(layoutHeight) || layoutHeight <= 0 ||
      !Number.isFinite(visualHeight) || visualHeight <= 0) return null;
  return Math.ceil(Math.max(layoutHeight, visualHeight));
}
