import { FileDown, FileSpreadsheet } from 'lucide-react';

interface ExportMenuProps {
  onExportPdf?: () => void;
  onExportCsv?: () => void;
  pdfLabel?: string;
  csvLabel?: string;
}

export function ExportMenu({
  onExportPdf,
  onExportCsv,
  pdfLabel = 'PDF',
  csvLabel = 'CSV',
}: ExportMenuProps) {
  if (!onExportPdf && !onExportCsv) return null;
  return (
    <div className="erp-glass-subtle inline-flex items-center rounded-xl p-0.5 gap-0.5 shrink-0">
      {onExportCsv && (
        <button
          type="button"
          onClick={onExportCsv}
          title="Download CSV spreadsheet"
          className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-white/80 dark:hover:bg-white/10 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
        >
          <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>{csvLabel}</span>
        </button>
      )}
      {onExportPdf && (
        <button
          type="button"
          onClick={onExportPdf}
          title="Download PDF report"
          className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-white/80 dark:hover:bg-white/10 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
        >
          <FileDown className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
          <span>{pdfLabel}</span>
        </button>
      )}
    </div>
  );
}
