export interface CsvColumn<T> {
  header: string;
  key?: keyof T;
  format?: (row: T) => string | number | boolean | null | undefined;
}

export interface CsvExportOptions<T> {
  filename: string;
  columns: Array<CsvColumn<T>>;
  rows: T[];
}

function escapeCsvCell(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  let text = String(raw);
  // Mitigate spreadsheet formula injection when opening exported files in Excel/Sheets
  if (/^[=+\-@\t\r]/.test(text) && !/^-[0-9]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function exportTableToCsv<T>({ filename, columns, rows }: CsvExportOptions<T>): void {
  const headerLine = columns.map((c) => escapeCsvCell(c.header)).join(',');
  const dataLines = rows.map((row) =>
    columns
      .map((col) => {
        const value = col.format ? col.format(row) : col.key ? row[col.key] : '';
        return escapeCsvCell(value);
      })
      .join(',')
  );

  // Prefix UTF-8 BOM so Excel parses accented characters and currency symbols cleanly
  const csvContent = `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  link.href = url;
  link.setAttribute('download', safeName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
