export function createDefaultPartsAnnexRows(count = 5) {
  return Array.from({ length: count }, () => ({
    descripcion: "",
    numeroParte: "",
    cantidad: "",
    observaciones: "",
  }));
}

export function isPartsAnnexSection(row) {
  return row?.tipoFilaAnexo === "seccion";
}

export function insertPartsAnnexSection(rows, index) {
  if (!Array.isArray(rows) || !Number.isInteger(index) || index < 0 || index > rows.length) return rows;
  return [...rows.slice(0, index), { tipoFilaAnexo: "seccion", titulo: "" }, ...rows.slice(index)];
}

export function getPartsAnnexItemNumbers(rows) {
  let number = 0;
  return rows.map((row) => isPartsAnnexSection(row) ? null : ++number);
}

export function normalizePartsAnnexRows(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return createDefaultPartsAnnexRows();

  return rows.map((row) => ({
    ...row,
    descripcion: row?.descripcion ?? "",
    numeroParte: row?.numeroParte === "" ? (row?.nParte ?? "") : (row?.numeroParte ?? row?.nParte ?? ""),
    cantidad: row?.cantidad ?? "",
    observaciones: row?.observaciones ?? row?.observacion ?? "",
  }));
}

export function hasPartsAnnexRowContent(row) {
  if (isPartsAnnexSection(row)) return String(row.titulo ?? "").trim().length > 0;
  return [row?.descripcion, row?.numeroParte, row?.nParte, row?.cantidad, row?.observaciones ?? row?.observacion]
    .some((value) => String(value ?? "").trim().length > 0);
}

export function removePartsAnnexRow(rows, index) {
  if (!Array.isArray(rows) || !Number.isInteger(index) || index < 0 || index >= rows.length) return rows;
  const remaining = rows.filter((_, rowIndex) => rowIndex !== index);
  return remaining.length ? remaining : createDefaultPartsAnnexRows(1);
}
