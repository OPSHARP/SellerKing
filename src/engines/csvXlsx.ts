import * as XLSX from "xlsx";

export function detectDelimiter(text: string): string {
  const lines = text
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .slice(0, 8);
  const count = (line: string, sep: string) => line.split(sep).length - 1;
  const best = ["\t", ",", ";", "|"]
    .map((sep) => [sep, Math.min(...lines.map((l) => count(l, sep)))] as const)
    .sort((a, b) => b[1] - a[1])[0];
  if (best && best[1] > 0) return best[0];
  return lines.some((l) => l.includes("\t")) ? "\t" : ",";
}

export function parseCsvText(rawText: string, delimiter = detectDelimiter(rawText)): string[][] {
  const text = rawText.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"' && cell.trim() === "") {
      inQuotes = true;
      cell = "";
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

export function toCsvString(rows: Array<Array<string | number | null | undefined>>): string {
  const esc = (v: string | number | null | undefined) => {
    const s = String(v ?? "").replace(/^(?=[=+\-@\t\r])/, "'");
    return `"${s.replace(/"/g, '""')}"`;
  };
  return "\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\r\n");
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadTextFile(content: string, filename: string, mime = "text/plain;charset=utf-8") {
  downloadBlob(new Blob([content], { type: mime }), filename);
}

export async function readSpreadsheetFile(
  file: File,
): Promise<{ sheets: Record<string, string[][]>; sheetNames: string[] }> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".csv") || lower.endsWith(".tsv") || lower.endsWith(".txt")) {
    const txt = await file.text();
    const rows = parseCsvText(txt);
    return { sheets: { Sheet1: rows }, sheetNames: ["Sheet1"] };
  }
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const sheets: Record<string, string[][]> = {};
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    const aoa = XLSX.utils.sheet_to_json<Array<string | number>>(ws, { header: 1, defval: "" });
    sheets[name] = aoa.map((r) => r.map((c) => String(c ?? "").trim()));
  }
  return { sheets, sheetNames: wb.SheetNames };
}

export function exportSheetsToXlsx(
  sheets: Record<string, Array<Array<string | number | null | undefined>>>,
  filename: string,
) {
  const wb = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) {
    const ws = XLSX.utils.aoa_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31) || "Sheet1");
  }
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  downloadBlob(
    new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    filename,
  );
}

export function escapeHtml(str: string): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function downloadWordHtml(htmlBody: string, filename: string, title = "Document") {
  const doc = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.5;margin:32px;color:#111827;} table{border-collapse:collapse;width:100%;} td,th{border:1px solid #cbd5e1;padding:6px 8px;text-align:left;}</style>
</head><body>${htmlBody}</body></html>`;
  downloadBlob(new Blob(["\ufeff", doc], { type: "application/msword" }), filename.endsWith(".doc") ? filename : `${filename}.doc`);
}
