export function resizeTextarea(element, getStyle) {
  if (!element || !element.clientWidth) return;
  const styles = getStyle(element);
  const borders = (parseFloat(styles.borderTopWidth) || 0) + (parseFloat(styles.borderBottomWidth) || 0);
  element.style.height = "auto";
  // A long placeholder can wrap into hundreds of pixels on a narrow phone.
  // Measure the empty control without it; preserve the placeholder itself.
  const placeholder = typeof element.value === "string" && !element.value ? element.placeholder : "";
  if (placeholder) element.placeholder = "";
  try {
    element.style.height = `${Math.ceil(element.scrollHeight + borders)}px`;
  } finally {
    if (placeholder) element.placeholder = placeholder;
  }
}
