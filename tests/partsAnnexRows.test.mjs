import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clearPartsAnnexRows, createDefaultPartsAnnexRows, getPartsAnnexItemNumbers, hasPartsAnnexRowContent, insertPartsAnnexItem, insertPartsAnnexSection, isPartsAnnexSection, movePartsAnnexItem, normalizePartsAnnexRows, removePartsAnnexRow } from "../src/utils/partsAnnexRows.mjs";

test("elimina solo la fila elegida y conserva el orden sin modificar el original", () => {
  const rows = [
    { descripcion: "Primera", numeroParte: "001", cantidad: "1" },
    { descripcion: "Intermedia", numeroParte: "002", cantidad: "2" },
    { descripcion: "Última", numeroParte: "003", cantidad: "3" },
  ];
  assert.deepEqual(removePartsAnnexRow(rows, 1), [rows[0], rows[2]]);
  assert.equal(rows.length, 3);
  assert.deepEqual(removePartsAnnexRow(rows, 0), [rows[1], rows[2]]);
  assert.deepEqual(removePartsAnnexRow(rows, 2), [rows[0], rows[1]]);
  assert.equal(removePartsAnnexRow(rows, 3), rows);
});

test("mantiene una fila vacía al eliminar la última y detecta contenido", () => {
  assert.deepEqual(removePartsAnnexRow([{ descripcion: "Única" }], 0), [{ descripcion: "", numeroParte: "", cantidad: "", observaciones: "" }]);
  assert.equal(hasPartsAnnexRowContent({ descripcion: " ", numeroParte: "", cantidad: "" }), false);
  assert.equal(hasPartsAnnexRowContent({ descripcion: "", numeroParte: "0001" }), true);
  assert.equal(hasPartsAnnexRowContent({ cantidad: 0 }), true);
  assert.equal(hasPartsAnnexRowContent({ observaciones: "Revisar montaje" }), true);
  assert.equal(hasPartsAnnexRowContent({ observacion: "Observación histórica" }), true);
  assert.equal(hasPartsAnnexRowContent({ observacion: "Anterior", observaciones: "" }), false);
});

test("normaliza registros antiguos sin alterar sus datos ni campos adicionales", () => {
  const original = [{ descripcion: "SELLO", numeroParte: "", nParte: "00123", cantidad: 0, observacion: "Montaje", otroDato: "conservar" }, { descripcion: "Bomba", numeroParte: "987", cantidad: "3" }];
  const copia = structuredClone(original);
  const normalizadas = normalizePartsAnnexRows(original);
  assert.deepEqual(original, copia);
  assert.deepEqual(normalizadas[0], { ...original[0], numeroParte: "00123", observaciones: "Montaje" });
  assert.deepEqual(normalizadas[1], { ...original[1], observaciones: "" });
  assert.deepEqual(createDefaultPartsAnnexRows(1)[0], { descripcion: "", numeroParte: "", cantidad: "", observaciones: "" });
});

test("formulario y PDF comparten el orden y conservan observaciones", () => {
  const source = readFileSync(new URL("../src/components/InspectionPartsAnnex.jsx", import.meta.url), "utf8");
  const [form, pdf] = source.split("export function InspectionPartsAnnexPdf");
  for (const section of [form, pdf]) {
    const headers = ["ÍTEM</th>", "CANTIDAD</th>", "N° PARTE</th>", "DESCRIPCIÓN / NOMBRE</th>", "OBSERVACIONES</th>"];
    const positions = headers.map((header) => section.indexOf(header));
    assert.ok(positions.every((position) => position >= 0));
    assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
  }
  assert.match(form, /updateRow\(index, "observaciones"/);
  assert.match(pdf, /filter\(hasPartsAnnexRowContent\)/);
  assert.match(pdf, /row\.observaciones/);
});

test("el anexo usa confirmación e iconos individuales en lugar de eliminar último", () => {
  const source = readFileSync(new URL("../src/components/InspectionPartsAnnex.jsx", import.meta.url), "utf8");
  assert.match(source, /hasPartsAnnexRowContent\(items\[index\]\).*window\.confirm/);
  assert.match(source, /onClick=\{\(\) => removeRow\(index\)\}/);
  assert.match(source, /aria-label=\{`Eliminar ítem \$\{itemNumbers\[index\]\}`\}/);
  assert.doesNotMatch(source, /Eliminar último|removeLastRow/);
});

test("inserta títulos antes, entre y después de ítems sin alterar los originales ni su numeración", () => {
  const rows = [{ descripcion: "A", extra: 5 }, { descripcion: "B" }];
  const original = structuredClone(rows);
  let result = insertPartsAnnexSection(rows, 0);
  result[0].titulo = "Sistema 1";
  result = insertPartsAnnexSection(result, 2);
  result[2].titulo = "Sistema 2";
  result = insertPartsAnnexSection(result, result.length);
  assert.deepEqual(rows, original);
  assert.deepEqual(getPartsAnnexItemNumbers(result), [null, 1, null, 2, null]);
  assert.equal(isPartsAnnexSection(result[2]), true);
  assert.equal(hasPartsAnnexRowContent(result[2]), true);
  assert.equal(hasPartsAnnexRowContent(result[4]), false);
  assert.equal(normalizePartsAnnexRows(result)[1].extra, 5);
  assert.equal(insertPartsAnnexSection(rows, -1), rows);
  assert.equal(insertPartsAnnexSection(rows, 3), rows);
});

test("inserta un ítem vacío en cualquier posición sin modificar las filas existentes", () => {
  const rows = [{ tipoFilaAnexo: "seccion", titulo: "A" }, { descripcion: "Primera", otroDato: "conservar" }, { tipoFilaAnexo: "seccion", titulo: "B" }, { descripcion: "Última" }];
  for (const index of [0, 2, rows.length]) {
    const result = insertPartsAnnexItem(rows, index);
    assert.deepEqual(result[index], createDefaultPartsAnnexRows(1)[0]);
    assert.deepEqual(result.filter((_, i) => i !== index), rows);
  }
  assert.equal(insertPartsAnnexItem(rows, -1), rows);
  assert.equal(insertPartsAnnexItem(rows, rows.length + 1), rows);
});

test("mueve un ítem entre filas y secciones conservando todos sus datos y el orden restante", () => {
  const rows = [{ tipoFilaAnexo: "seccion", titulo: "A" }, { descripcion: "Primera", numeroParte: "001", extra: "dato" }, { tipoFilaAnexo: "seccion", titulo: "B" }, { descripcion: "Última", observaciones: "nota" }];
  const original = structuredClone(rows);
  const moved = movePartsAnnexItem(rows, 1, 1);
  assert.deepEqual(moved, [rows[0], rows[2], rows[1], rows[3]]);
  assert.deepEqual(getPartsAnnexItemNumbers(moved), [null, null, 1, 2]);
  assert.deepEqual(movePartsAnnexItem(moved, 2, -1), rows);
  assert.deepEqual(movePartsAnnexItem(rows, 3, -1), [rows[0], rows[1], rows[3], rows[2]]);
  assert.equal(movePartsAnnexItem(rows, 3, 1), rows);
  assert.equal(movePartsAnnexItem(rows, 0, 1), rows);
  assert.equal(movePartsAnnexItem(rows, 1, 0), rows);
  assert.deepEqual(rows, original);
});

test("vaciar el anexo solicita confirmación y solo devuelve una fila vacía si se acepta", () => {
  let prompt;
  assert.equal(clearPartsAnnexRows((message) => { prompt = message; return false; }), null);
  assert.match(prompt, /todos los ítems y títulos de sección/);
  assert.match(prompt, /no se puede deshacer/);
  assert.deepEqual(clearPartsAnnexRows(() => true), createDefaultPartsAnnexRows(1));
});
