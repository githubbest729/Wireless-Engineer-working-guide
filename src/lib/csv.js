// Minimal RFC 4180-style CSV parser/serializer (quotes, embedded commas/newlines, CRLF).

export function parseCSV(text) {
  const rows = [];
  let row = [], field = '', inQ = false;
  const src = String(text).replace(/^﻿/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQ) {
      if (c === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; } else inQ = false;
      } else field += c;
    } else if (c === '"') inQ = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((x) => x !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((x) => x !== '')) rows.push(row);
  return rows;
}

/** Parse CSV into objects using the header row. */
export function csvToObjects(text) {
  const rows = parseCSV(text);
  if (rows.length < 1) return [];
  const head = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}

function esc(v) {
  let s = v === undefined || v === null ? '' : String(v);
  // Neutralise spreadsheet formula injection when the CSV is opened in Excel/Sheets.
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export function objectsToCSV(objs, columns) {
  const cols = columns || [...new Set(objs.flatMap((o) => Object.keys(o)))];
  return [cols.join(','), ...objs.map((o) => cols.map((c) => esc(o[c])).join(','))].join('\r\n');
}
