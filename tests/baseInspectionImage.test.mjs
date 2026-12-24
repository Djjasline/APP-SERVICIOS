import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";

test("las imágenes base de inspección acceden al estado del formulario y existen en la aplicación", async () => {
  for (const [file, component, image] of [
    ["HojaInspeccionHidro.jsx", "HojaInspeccionHidro", "hidro-base.png"],
    ["HojaInspeccionCamara.jsx", "HojaInspeccionCamara", "estado-equipo-camara.png"],
  ]) {
    const source = await readFile(new URL(`../src/app/vehiculos/inspeccion/${file}`, import.meta.url), "utf8");
    const componentStart = source.indexOf(`export default function ${component}(`);
    const handlerStart = source.indexOf("const addBaseImage = () =>");
    const handlerEnd = source.indexOf("};", handlerStart);
    assert.ok(componentStart >= 0 && handlerStart > componentStart, `${file}: el manejador debe estar dentro del componente`);
    assert.ok(handlerEnd > handlerStart);
    const handler = source.slice(handlerStart, handlerEnd + 2);
    assert.match(handler, /data\.estadoEquipo/);
    assert.match(handler, /actuales\.length >= 12/);
    assert.match(handler, /actuales\.some/);
    assert.match(handler, /setData\(\(prev\)/);
    assert.match(handler, /puntos: \[\]/);
    assert.ok(source.includes(`"/${image}"`));
    await access(new URL(`../public/${image}`, import.meta.url));
  }
});
