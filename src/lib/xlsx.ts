import "server-only";
import ExcelJS from "exceljs";

export type Column = { header: string; key: string; width?: number; money?: boolean };

// Spreadsheet apps run cells starting with = + - @ as formulas; neutralise text values.
const safe = (v: unknown) => (typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : v);

export type Sheet = { name: string; columns: Column[]; rows: Record<string, unknown>[] };

function addSheet(wb: ExcelJS.Workbook, { name, columns, rows }: Sheet) {
  const ws = wb.addWorksheet(name.slice(0, 31), { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = columns.map((c) => ({ header: c.header, key: c.key, width: c.width ?? Math.max(12, c.header.length + 4), style: c.money ? { numFmt: "#,##0.00" } : {} }));
  for (const row of rows) ws.addRow(Object.fromEntries(Object.entries(row).map(([k, v]) => [k, safe(v)])));
  const head = ws.getRow(1);
  head.font = { bold: true };
  head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFD800" } };
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };
}

/** .xlsx download with one or more sheets: bold frozen header row with filter, sensible widths, #,##0.00 for money columns. */
export async function xlsxWorkbookResponse(filename: string, sheets: Sheet[]) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Tyre Space HR";
  for (const sheet of sheets) addSheet(wb, sheet);
  const buffer = await wb.xlsx.writeBuffer();
  return new Response(buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

export const xlsxResponse = (filename: string, sheetName: string, columns: Column[], rows: Record<string, unknown>[]) =>
  xlsxWorkbookResponse(filename, [{ name: sheetName, columns, rows }]);
