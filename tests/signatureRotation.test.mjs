import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createCanvas } from "@napi-rs/canvas";
import { resizeSignatureCanvas } from "../src/components/resizeSignatureCanvas.mjs";

const pixels = (canvas) => {
  const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
  return data.filter((_, index) => index % 4 === 3).some((alpha) => alpha > 0);
};

test("la firma se conserva al reducir y ampliar el lienzo, y puede borrarse", () => {
  const canvas = createCanvas(300, 120);
  const context = canvas.getContext("2d");
  context.fillRect(200, 30, 30, 20);
  let empty = false;
  const signature = { getCanvas: () => canvas, isEmpty: () => empty };
  const makeCanvas = () => createCanvas(1, 1);
  resizeSignatureCanvas(signature, 150, 120, makeCanvas);
  assert.equal(pixels(canvas), true);
  assert.equal(signature.isEmpty(), false);
  resizeSignatureCanvas(signature, 300, 120, makeCanvas);
  assert.equal(pixels(canvas), true);
  const before = canvas.getContext("2d").getImageData(0, 0, 150, 120).data;
  for (let i = 0; i < 4; i += 1) {
    resizeSignatureCanvas(signature, 150, 120, makeCanvas);
    resizeSignatureCanvas(signature, 300, 120, makeCanvas);
  }
  assert.deepEqual(canvas.getContext("2d").getImageData(0, 0, 150, 120).data, before);
  canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
  empty = true;
  resizeSignatureCanvas(signature, 150, 120, makeCanvas);
  assert.equal(pixels(canvas), false);
});

test("la aplicación instalada permite girar sin salir del modo independiente", async () => {
  const manifest = JSON.parse(await readFile(new URL("../public/manifest.json", import.meta.url), "utf8"));
  assert.equal(manifest.orientation, "any");
  assert.equal(manifest.display, "standalone");
});
