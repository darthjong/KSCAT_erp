import { useMemo, useRef, type FormEvent, type PointerEvent } from 'react';
import { motion } from 'motion/react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ArrowRight,
  Building2,
  CalendarDays,
  Check,
  Mail,
  MapPin,
  MessageSquareText,
  Phone,
  RotateCcw,
  User,
  UserCheck,
} from 'lucide-react';
import { normalizePdfText, sanitizePdfFilename } from '../../lib/pdfExport';
import type { EventGuestForm, EventGuestFormField } from '../../types/erp';

export const STANDARD_PHOTO_FIELDS: EventGuestFormField[] = [
  { id: 'fld_date', key: 'date', label: 'Date', type: 'date', required: true, placeholder: 'YYYY-MM-DD', tall: false },
  { id: 'fld_company', key: 'company_name', label: 'Company Name', type: 'text', required: true, placeholder: 'Company or organization name', tall: false },
  { id: 'fld_last_name', key: 'last_name', label: 'Last Name', type: 'text', required: true, placeholder: 'Family name / surname', tall: false },
  { id: 'fld_first_name', key: 'first_name', label: 'First Name', type: 'text', required: true, placeholder: 'Given name', tall: false },
  { id: 'fld_contact_no', key: 'contact_no', label: 'Contact no.', type: 'tel', required: false, placeholder: '+63 9XX XXX XXXX', tall: false },
  { id: 'fld_email', key: 'email', label: 'Email', type: 'email', required: false, placeholder: 'guest@company.com', tall: false },
  { id: 'fld_position', key: 'position', label: 'Position', type: 'text', required: false, placeholder: 'Job title / role', tall: false },
  { id: 'fld_contact_person', key: 'contact_person', label: 'Contact Person In KSCAT', type: 'text', required: false, placeholder: 'Attending KSCAT representative', tall: false },
  {
    id: 'fld_interest',
    key: 'interest_notes',
    label: 'Interest in Products / Discussion',
    type: 'textarea',
    required: false,
    placeholder: 'Products discussed, process equipment, automation needs, or follow-up notes',
    tall: true,
  },
];

export function parseGuestFormFields(fieldsJson?: string | null): EventGuestFormField[] {
  if (!fieldsJson) return STANDARD_PHOTO_FIELDS;
  try {
    const parsed = JSON.parse(fieldsJson);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as EventGuestFormField[];
    }
  } catch {
    // fallback to standard format
  }
  return STANDARD_PHOTO_FIELDS;
}

export interface ClientSheetDraft {
  event_name: string;
  event_date_display: string;
  venue?: string;
  sheet_title: string;
  company_subtitle: string;
  show_logo: number | boolean;
  title_color: string;
  date_color: string;
  fields: EventGuestFormField[];
}

interface ClientInformationSheetProps {
  sheet: ClientSheetDraft;
  mode: 'preview' | 'fill';
  values?: Record<string, string>;
  onChangeValue?: (key: string, value: string) => void;
  onSubmit?: (e: FormEvent) => void;
  submitting?: boolean;
  submitLabel?: string;
  onClear?: () => void;
  readOnlyHint?: boolean;
}

function getFieldIcon(field: EventGuestFormField) {
  const key = `${field.key} ${field.label}`.toLowerCase();
  if (field.type === 'date' || key.includes('date')) return CalendarDays;
  if (field.type === 'email' || key.includes('email')) return Mail;
  if (field.type === 'tel' || key.includes('phone') || key.includes('contact no')) return Phone;
  if (key.includes('company') || key.includes('organization')) return Building2;
  if (key.includes('contact person') || key.includes('representative')) return UserCheck;
  if (field.type === 'textarea' || field.tall || key.includes('interest') || key.includes('notes')) {
    return MessageSquareText;
  }
  return User;
}

export function ClientInformationSheet({
  sheet,
  mode,
  values = {},
  onChangeValue,
  onSubmit,
  submitting = false,
  submitLabel = 'Submit Information Sheet',
  onClear,
  readOnlyHint = false,
}: ClientInformationSheetProps) {
  const showLogo = Boolean(sheet.show_logo);
  const titleColor = sheet.title_color || '#f59e0b';
  const dateColor = sheet.date_color || '#2563eb';
  const cardRef = useRef<HTMLDivElement | null>(null);

  const requiredFields = useMemo(
    () => sheet.fields.filter((f) => f.required),
    [sheet.fields]
  );

  const completedRequired = useMemo(
    () => requiredFields.filter((f) => String(values[f.key] || '').trim().length > 0).length,
    [requiredFields, values]
  );

  const completedTotal = useMemo(
    () => sheet.fields.filter((f) => String(values[f.key] || '').trim().length > 0).length,
    [sheet.fields, values]
  );

  const progressPct = useMemo(() => {
    if (requiredFields.length > 0) {
      return Math.round((completedRequired / requiredFields.length) * 100);
    }
    return sheet.fields.length > 0 ? Math.round((completedTotal / sheet.fields.length) * 100) : 0;
  }, [completedRequired, completedTotal, requiredFields.length, sheet.fields.length]);

  const handleCardPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (mode !== 'fill' || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    cardRef.current.style.setProperty('--spotlight-x', `${x}px`);
    cardRef.current.style.setProperty('--spotlight-y', `${y}px`);
  };

  const isAllRequiredDone = requiredFields.length > 0 && completedRequired === requiredFields.length;

  const sheetCard = (
    <motion.div
      ref={cardRef}
      onPointerMove={handleCardPointerMove}
      initial={mode === 'fill' ? { opacity: 0, y: 26, scale: 0.985 } : false}
      animate={mode === 'fill' ? { opacity: 1, y: 0, scale: 1 } : undefined}
      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
      className="group/card relative w-full max-w-[820px] mx-auto rounded-2xl bg-white/95 backdrop-blur-xl text-zinc-900 border border-white/60 shadow-[0_28px_80px_-20px_rgba(2,8,23,0.58)] overflow-hidden"
    >
      {/* Top gradient accent bar */}
      <div
        className="h-1.5 w-full"
        style={{
          background: `linear-gradient(90deg, ${dateColor} 0%, ${titleColor} 55%, ${dateColor} 100%)`,
        }}
      />

      {/* Pointer-tracked subtle light sheen */}
      {mode === 'fill' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 group-hover/card:opacity-100 transition-opacity duration-300"
          style={{
            background:
              'radial-gradient(560px circle at var(--spotlight-x, 50%) var(--spotlight-y, 20%), rgba(56, 189, 248, 0.08), transparent 45%)',
          }}
        />
      )}

      {/* Modern Hero Header */}
      <header className="relative px-6 pt-6 pb-5 sm:px-9 sm:pt-8 sm:pb-6 border-b border-zinc-200/80 bg-gradient-to-b from-zinc-50/90 via-white/70 to-white/40">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-2 flex-1">
            <motion.div
              initial={mode === 'fill' ? { opacity: 0, x: -12 } : false}
              animate={mode === 'fill' ? { opacity: 1, x: 0 } : undefined}
              transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase"
            >
              <span>{sheet.sheet_title || 'Client Information Sheet'}</span>
              {sheet.company_subtitle && (
                <>
                  <span aria-hidden="true" className="text-zinc-300">·</span>
                  <span className="truncate">{sheet.company_subtitle}</span>
                </>
              )}
            </motion.div>

            <motion.h1
              initial={mode === 'fill' ? { opacity: 0, y: 12 } : false}
              animate={mode === 'fill' ? { opacity: 1, y: 0 } : undefined}
              transition={{ duration: 0.5, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
              className="font-display text-2xl sm:text-[32px] font-bold tracking-tight leading-tight text-zinc-900"
              style={{ textWrap: 'balance' }}
            >
              {sheet.event_name || 'Event Registration'}
            </motion.h1>

            <motion.div
              initial={mode === 'fill' ? { opacity: 0, y: 8 } : false}
              animate={mode === 'fill' ? { opacity: 1, y: 0 } : undefined}
              transition={{ duration: 0.45, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-0.5 text-xs sm:text-[13px]"
            >
              {sheet.event_date_display && (
                <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: dateColor }}>
                  <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                  <span>{sheet.event_date_display}</span>
                </span>
              )}
              {sheet.venue && (
                <span className="inline-flex items-center gap-1.5 text-zinc-600">
                  <MapPin className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                  <span>{sheet.venue}</span>
                </span>
              )}
            </motion.div>
          </div>

          {/* Upper-right Transparent Corporate Logo */}
          {showLogo && (
            <motion.img
              initial={mode === 'fill' ? { opacity: 0, scale: 0.9 } : false}
              animate={mode === 'fill' ? { opacity: 1, scale: 1 } : undefined}
              transition={{ duration: 0.45, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
              src="/assets/aistudio/kscat_logo_5a3936b7.png"
              alt={sheet.company_subtitle || 'Company Logo'}
              referrerPolicy="no-referrer"
              className="h-9 sm:h-11 w-auto max-w-[140px] object-contain object-right bg-transparent shrink-0"
            />
          )}
        </div>

        {/* Animated Live Progress Indicator (Fill Mode) */}
        {mode === 'fill' && (
          <div className="mt-5 pt-4 border-t border-zinc-200/70 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-medium">
              <span className="text-zinc-500">
                {isAllRequiredDone
                  ? 'All required fields completed — ready to submit'
                  : 'Registration progress'}
              </span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  isAllRequiredDone ? 'text-emerald-700' : 'text-zinc-700'
                }`}
              >
                {requiredFields.length > 0
                  ? `${completedRequired}/${requiredFields.length} required · ${progressPct}%`
                  : `${completedTotal}/${sheet.fields.length} filled · ${progressPct}%`}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-zinc-200/80 overflow-hidden">
              <motion.div
                className="h-full rounded-full"
                initial={{ width: 0 }}
                animate={{
                  width: `${progressPct}%`,
                  backgroundColor: isAllRequiredDone ? '#059669' : dateColor,
                }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>
          </div>
        )}
      </header>

      {/* Modern Responsive 2-Column Field Grid */}
      <div className="relative px-6 py-6 sm:px-9 sm:py-7">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-4">
          {sheet.fields.map((field, idx) => {
            const isTall = Boolean(field.tall || field.type === 'textarea');
            const val = values[field.key] ?? '';
            const isFilled = String(val).trim().length > 0;
            const FieldIcon = getFieldIcon(field);

            return (
              <motion.div
                key={field.id}
                initial={mode === 'fill' ? { opacity: 0, y: 14 } : false}
                animate={mode === 'fill' ? { opacity: 1, y: 0 } : undefined}
                transition={{
                  duration: 0.38,
                  delay: mode === 'fill' ? Math.min(0.45, 0.16 + idx * 0.04) : 0,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className={isTall ? 'md:col-span-2 space-y-1.5' : 'space-y-1.5'}
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`guest-field-${field.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700"
                  >
                    <FieldIcon className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span>{field.label}</span>
                    {field.required && mode === 'fill' && (
                      <span className="text-red-500 font-bold" title="Required">
                        *
                      </span>
                    )}
                  </label>
                  {mode === 'fill' && isFilled && (
                    <motion.span
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                      className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700"
                    >
                      <Check className="w-3 h-3" />
                      <span>Done</span>
                    </motion.span>
                  )}
                </div>

                {mode === 'preview' ? (
                  <div
                    className={`w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 text-xs text-zinc-400 flex ${
                      isTall ? 'min-h-[96px] items-start py-3' : 'min-h-[42px] items-center'
                    }`}
                  >
                    {readOnlyHint ? field.placeholder || `Enter ${field.label.toLowerCase()}` : ''}
                  </div>
                ) : field.type === 'textarea' || isTall ? (
                  <textarea
                    id={`guest-field-${field.id}`}
                    rows={4}
                    required={field.required}
                    value={val}
                    onChange={(e) => onChangeValue?.(field.key, e.target.value)}
                    placeholder={field.placeholder || ''}
                    className={`w-full min-h-[108px] px-3.5 py-2.5 rounded-xl border text-sm text-zinc-900 bg-zinc-50/60 hover:bg-white focus:bg-white placeholder:text-zinc-400 transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-offset-0 resize-y ${
                      isFilled
                        ? 'border-zinc-300 bg-white'
                        : 'border-zinc-200'
                    }`}
                    style={{
                      ['--tw-ring-color' as string]: `${dateColor}45`,
                    }}
                  />
                ) : field.type === 'select' ? (
                  <select
                    id={`guest-field-${field.id}`}
                    required={field.required}
                    value={val}
                    onChange={(e) => onChangeValue?.(field.key, e.target.value)}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm text-zinc-900 bg-zinc-50/60 hover:bg-white focus:bg-white transition-all duration-150 focus:outline-none focus:ring-2 ${
                      isFilled ? 'border-zinc-300 bg-white' : 'border-zinc-200'
                    }`}
                    style={{
                      ['--tw-ring-color' as string]: `${dateColor}45`,
                    }}
                  >
                    <option value="">Select an option...</option>
                    {(field.options ?? []).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id={`guest-field-${field.id}`}
                    type={
                      field.type === 'date'
                        ? 'date'
                        : field.type === 'email'
                          ? 'email'
                          : field.type === 'tel'
                            ? 'tel'
                            : 'text'
                    }
                    required={field.required}
                    value={val}
                    onChange={(e) => onChangeValue?.(field.key, e.target.value)}
                    placeholder={field.placeholder || ''}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm text-zinc-900 bg-zinc-50/60 hover:bg-white focus:bg-white placeholder:text-zinc-400 transition-all duration-150 focus:outline-none focus:ring-2 ${
                      field.type === 'date' ? 'font-mono tabular-nums' : ''
                    } ${isFilled ? 'border-zinc-300 bg-white' : 'border-zinc-200'}`}
                    style={{
                      ['--tw-ring-color' as string]: `${dateColor}45`,
                    }}
                  />
                )}
              </motion.div>
            );
          })}
        </div>

        {/* Integrated Modern Form Footer Actions (Fill Mode) */}
        {mode === 'fill' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="mt-7 pt-5 border-t border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <p className="text-xs text-zinc-500">
              Fields marked with <span className="text-red-500 font-semibold">*</span> are required.
            </p>
            <div className="flex items-center gap-2.5">
              {onClear && (
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={onClear}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </motion.button>
              )}
              <motion.button
                whileHover={submitting ? undefined : { scale: 1.015, y: -1 }}
                whileTap={submitting ? undefined : { scale: 0.975 }}
                type="submit"
                disabled={submitting}
                style={{
                  background: `linear-gradient(135deg, ${dateColor} 0%, #0f172a 135%)`,
                }}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-xl text-white text-xs sm:text-[13px] font-semibold shadow-lg shadow-slate-900/20 disabled:opacity-60 transition-opacity whitespace-nowrap shrink-0"
              >
                <span>{submitting ? 'Submitting...' : submitLabel}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </motion.button>
            </div>
          </motion.div>
        )}
      </div>
    </motion.div>
  );

  if (mode === 'preview') {
    return sheetCard;
  }

  return (
    <form onSubmit={onSubmit} className="relative z-10">
      {sheetCard}
    </form>
  );
}

function hexToRgbTuple(hex: string, fallback: [number, number, number]): [number, number, number] {
  const clean = String(hex || '').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

async function loadLogoBase64(): Promise<string | null> {
  try {
    const res = await fetch('/assets/aistudio/kscat_logo_5a3936b7.png');
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function exportClientInformationSheetPdf(
  form: Pick<
    EventGuestForm,
    | 'ref'
    | 'event_name'
    | 'event_date_display'
    | 'venue'
    | 'sheet_title'
    | 'company_subtitle'
    | 'show_logo'
    | 'title_color'
    | 'date_color'
    | 'fields_json'
  >
): Promise<void> {
  const fields = parseGuestFormFields(form.fields_json);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;

  let cursorY = 14;

  // Top-right logo & legal subtitle
  if (form.show_logo) {
    const logoDataUrl = await loadLogoBase64();
    if (logoDataUrl) {
      try {
        doc.addImage(logoDataUrl, 'PNG', pageWidth - margin - 46, cursorY, 46, 12);
        cursorY += 13.5;
      } catch {
        // skip image if decoding fails
      }
    }
  }
  if (form.company_subtitle) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(39, 39, 42);
    doc.text(normalizePdfText(form.company_subtitle).toUpperCase(), pageWidth - margin, cursorY + 2, {
      align: 'right',
    });
    cursorY += 8;
  } else {
    cursorY += 6;
  }

  // Centered Event Name
  const titleRgb = hexToRgbTuple(form.title_color, [234, 179, 8]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(titleRgb[0], titleRgb[1], titleRgb[2]);
  doc.setDrawColor(66, 32, 6);
  doc.setLineWidth(0.35);
  doc.text(normalizePdfText(form.event_name || 'EVENT').toUpperCase(), pageWidth / 2, cursorY + 4, {
    align: 'center',
    renderingMode: 'fillThenStroke',
  });
  cursorY += 11;

  // Centered Date Display
  const dateRgb = hexToRgbTuple(form.date_color, [29, 78, 216]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(dateRgb[0], dateRgb[1], dateRgb[2]);
  doc.text(normalizePdfText(form.event_date_display || '').toUpperCase(), pageWidth / 2, cursorY + 2, {
    align: 'center',
  });
  cursorY += 6;

  if (form.venue) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(normalizePdfText(form.venue), pageWidth / 2, cursorY + 1, { align: 'center' });
    cursorY += 5;
  } else {
    cursorY += 2;
  }

  // Sheet header bar + 2-column ruled grid using Times/Serif font to mirror printable paper sheet
  const sheetTitle = normalizePdfText(form.sheet_title || 'CLIENT INFORMATION SHEET').toUpperCase();
  doc.setDrawColor(24, 24, 27);
  doc.setLineWidth(0.5);
  doc.rect(margin, cursorY, contentWidth, 10);
  doc.setFont('times', 'normal');
  doc.setFontSize(13);
  doc.setTextColor(24, 24, 27);
  doc.text(sheetTitle, pageWidth / 2, cursorY + 6.8, { align: 'center' });
  cursorY += 10;

  const body = fields.map((fld) => [normalizePdfText(fld.label), '']);

  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin, bottom: 16 },
    tableWidth: contentWidth,
    theme: 'grid',
    body,
    styles: {
      font: 'times',
      fontSize: 11.5,
      textColor: [24, 24, 27],
      lineColor: [24, 24, 27],
      lineWidth: 0.35,
      fillColor: [255, 255, 255],
      valign: 'middle',
      cellPadding: { top: 3, right: 3.5, bottom: 3, left: 3.5 },
    },
    columnStyles: {
      0: { cellWidth: contentWidth * 0.41, halign: 'left' },
      1: { cellWidth: contentWidth * 0.59, halign: 'left' },
    },
    didParseCell(data) {
      if (data.section === 'body') {
        const fld = fields[data.row.index];
        const isTall = Boolean(fld?.tall || fld?.type === 'textarea');
        data.cell.styles.minCellHeight = isTall ? 34 : 11;
        if (isTall && data.column.index === 0) {
          data.cell.styles.halign = 'center';
        }
      }
    },
  });

  const safeName = sanitizePdfFilename(`${form.event_name || form.ref}-client-information-sheet`);
  doc.save(`${safeName}.pdf`);
}
