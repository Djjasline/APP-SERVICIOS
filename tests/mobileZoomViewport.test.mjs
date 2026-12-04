import test from "node:test";
import assert from "node:assert/strict";
import { mobileZoomViewportHeight } from "../src/utils/mobileZoomViewport.mjs";

test("extiende la altura solo cuando se reduce el zoom en móvil", () => {
  assert.equal(mobileZoomViewportHeight({ width: 393, layoutHeight: 851, visualHeight: 1309.2, scale: 0.65 }), 1310);
  assert.equal(mobileZoomViewportHeight({ width: 393, layoutHeight: 851, visualHeight: 851, scale: 1 }), null);
  assert.equal(mobileZoomViewportHeight({ width: 393, layoutHeight: 851, visualHeight: 450, scale: 2 }), null);
  assert.equal(mobileZoomViewportHeight({ width: 1440, layoutHeight: 900, visualHeight: 1300, scale: 0.7 }), null);
});

test("ignora medidas inválidas y no reduce la altura original", () => {
  assert.equal(mobileZoomViewportHeight({ width: 393, layoutHeight: 851, visualHeight: 500, scale: 0.8 }), 851);
  assert.equal(mobileZoomViewportHeight({ width: 393, layoutHeight: 851, visualHeight: 0, scale: 0.8 }), null);
  assert.equal(mobileZoomViewportHeight({ width: 393, layoutHeight: 851, visualHeight: 1000, scale: 0 }), null);
});
