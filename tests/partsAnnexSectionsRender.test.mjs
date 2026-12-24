import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { movePartsAnnexItem } from "../src/utils/partsAnnexRows.mjs";
import { createPartsAnnexWorkbook } from "../src/utils/partsAnnexExcel.mjs";
import { readPartsAnnexFile } from "../src/utils/partsAnnexImport.mjs";

test("los cuatro formularios con anexo usan el mismo editor y PDF", async () => {
  for (const [form, pdf] of [
    ["inspeccion/HojaInspeccionHidro.jsx", "inspeccion/InspeccionHidroPDF.jsx"],
    ["inspeccion/HojaInspeccionCamara.jsx", "inspeccion/InspeccionCamaraPDF.jsx"],
    ["inspeccion/HojaInspeccionBarredora.jsx", "inspeccion/InspeccionBarredoraPDF.jsx"],
    ["informe/NuevoInforme.jsx", "informe/InformePDF.jsx"],
  ]) {
    const editor = await readFile(new URL(`../src/app/vehiculos/${form}`, import.meta.url), "utf8");
    const output = await readFile(new URL(`../src/app/vehiculos/${pdf}`, import.meta.url), "utf8");
    assert.match(editor, /<InspectionPartsAnnex\b/);
    assert.match(output, /<InspectionPartsAnnexPdf\b/);
  }
});

test("el editor y el PDF muestran secciones, piezas y numeración en el orden correcto", async () => {
  const previousUrl = process.env.VITE_SUPABASE_URL;
  const previousKey = process.env.VITE_SUPABASE_ANON_KEY;
  process.env.VITE_SUPABASE_URL = "http://127.0.0.1:54321";
  process.env.VITE_SUPABASE_ANON_KEY = "offline-test";
  const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "silent" });
  try {
    const component = await vite.ssrLoadModule("/src/components/InspectionPartsAnnex.jsx");
    const rows = [
      { tipoFilaAnexo: "seccion", titulo: "Sistema A" },
      { descripcion: "Primera", numeroParte: "001", cantidad: "2" },
      { tipoFilaAnexo: "seccion", titulo: "Sistema B" },
      { descripcion: "Segunda", numeroParte: "002", observaciones: "Revisar" },
      { tipoFilaAnexo: "seccion", titulo: "" },
    ];
    const form = renderToStaticMarkup(React.createElement(component.default, { rows, onChange: () => {} }));
    const pdf = renderToStaticMarkup(React.createElement(component.InspectionPartsAnnexPdf, { rows, styles: { sectionTitle: {}, tbl: {}, th: {}, cell: {} } }));
    for (const html of [form, pdf]) {
      const locations = ["Sistema A", "Primera", "Sistema B", "Segunda"].map((text) => html.indexOf(text));
      assert.ok(locations.every((index) => index >= 0));
      assert.deepEqual(locations, [...locations].sort((a, b) => a - b));
      assert.match(html, /colSpan="5"/);
    }
    assert.match(form, /Insertar título antes de la fila 2/);
    assert.match(form, /Eliminar ítem 2/);
    assert.match(form, /Insertar ítem antes de la fila 2/);
    assert.match(form, /Subir ítem 1/);
    assert.match(form, /Bajar ítem 1/);
    assert.match(form, /Eliminar todo el listado/);
    assert.doesNotMatch(pdf, /Eliminar todo el listado/);
    assert.match(pdf, />1<\/td>/);
    assert.match(pdf, />2<\/td>/);
    assert.doesNotMatch(pdf, />3<\/td>/);
    assert.equal(renderToStaticMarkup(React.createElement(component.InspectionPartsAnnexPdf, { rows, enabled: false })), "");

    const moved = movePartsAnnexItem(rows, 1, 1);
    const movedPdf = renderToStaticMarkup(React.createElement(component.InspectionPartsAnnexPdf, { rows: moved, styles: { sectionTitle: {}, tbl: {}, th: {}, cell: {} } }));
    assert.ok(movedPdf.indexOf("Sistema B") < movedPdf.indexOf("Primera"));
    const blob = new Blob([createPartsAnnexWorkbook(moved)]);
    Object.defineProperty(blob, "name", { value: "anexo.xlsx" });
    const imported = await readPartsAnnexFile(blob);
    assert.deepEqual(imported.map((row) => row.titulo || row.descripcion), ["Sistema A", "Sistema B", "Primera", "Segunda"]);
  } finally {
    await vite.close();
    if (previousUrl === undefined) delete process.env.VITE_SUPABASE_URL; else process.env.VITE_SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.VITE_SUPABASE_ANON_KEY; else process.env.VITE_SUPABASE_ANON_KEY = previousKey;
  }
});
