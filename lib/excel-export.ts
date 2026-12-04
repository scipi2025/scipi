import ExcelJS from 'exceljs';

/**
 * .xlsx files for the admin exports (server code only).
 * Dates become real Excel dates shown in Romanian time, booleans become "Da" / "Nu"
 * and null values stay empty cells.
 */

export type ExcelValue = string | number | boolean | Date | null | undefined;

export interface ExcelColumn<Row> {
  header: string;
  value: (row: Row) => ExcelValue;
  /** A calendar day stored at UTC midnight (e.g. membership validity): shown as dd.mm.yyyy, with no time-zone shift. */
  dateOnly?: boolean;
  /** Width in characters; derived from the content when omitted. */
  width?: number;
}

const DATE_TIME_FORMAT = 'dd.mm.yyyy hh:mm';
const DATE_FORMAT = 'dd.mm.yyyy';
const MAX_CELL_TEXT = 32767; // Excel's limit for one cell
const MIN_WIDTH = 8;
const MAX_WIDTH = 60;

const romanianClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Bucharest',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/**
 * Excel dates have no time zone: a cell shows the UTC fields of the Date it was given.
 * This returns a Date whose UTC fields are the Romanian wall-clock time of `date`.
 */
export function toRomanianTime(date: Date) {
  const parts: Record<string, number> = {};
  for (const part of romanianClock.formatToParts(date)) parts[part.type] = Number(part.value);
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second));
}

function toCell(value: ExcelValue, dateOnly?: boolean): ExcelJS.CellValue {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'boolean') return value ? 'Da' : 'Nu';
  if (value instanceof Date) {
    return dateOnly
      ? new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()))
      : toRomanianTime(value);
  }
  if (typeof value === 'string') return value.slice(0, MAX_CELL_TEXT);
  return value;
}

/** Characters needed to show the value (longest line for multi-line text). */
function displayLength(value: ExcelJS.CellValue, dateOnly?: boolean) {
  if (value === null) return 0;
  if (value instanceof Date) return dateOnly ? DATE_FORMAT.length : DATE_TIME_FORMAT.length;
  return String(value)
    .split('\n')
    .reduce((longest, line) => Math.max(longest, line.length), 0);
}

/** One-sheet workbook: bold, frozen header row with filters, then one row per item. */
export async function buildXlsx<Row>(sheetName: string, columns: ExcelColumn<Row>[], rows: Row[]) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'SCIPI';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(sheetName, { views: [{ state: 'frozen', ySplit: 1 }] });

  const header = sheet.addRow(columns.map((column) => column.header));
  header.eachCell((cell) => {
    cell.font = { bold: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF2F7' } };
    cell.alignment = { vertical: 'middle' };
  });

  // room for the header text and its filter button
  const widths = columns.map((column) => column.header.length + 4);

  for (const item of rows) {
    const values = columns.map((column, index) => {
      const value = toCell(column.value(item), column.dateOnly);
      widths[index] = Math.max(widths[index], displayLength(value, column.dateOnly) + 2);
      return value;
    });
    const row = sheet.addRow(values);
    values.forEach((value, index) => {
      if (value instanceof Date) {
        row.getCell(index + 1).numFmt = columns[index].dateOnly ? DATE_FORMAT : DATE_TIME_FORMAT;
      }
    });
  }

  columns.forEach((column, index) => {
    sheet.getColumn(index + 1).width = column.width ?? Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, widths[index]));
  });
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };

  // In Node, writeBuffer() resolves to a Buffer; copy it into a plain Uint8Array for the response body
  return new Uint8Array(await workbook.xlsx.writeBuffer());
}
