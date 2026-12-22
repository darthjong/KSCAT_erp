import {
  Briefcase,
  CalendarClock,
  CalendarDays,
  CalendarSync,
  ClipboardCheck,
  Clock,
  ClockAlert,
  Home,
  Palmtree,
  TimerReset,
} from 'lucide-react';
import type { EssRequestItem, EssRequestType } from '../../types/erp';

export type EssSectionKey =
  | 'applications'
  | 'requests'
  | 'dtr'
  | 'timesheet'
  | 'leave_ledger'
  | 'loan_ledger'
  | 'profile'
  | 'reports';

export interface EssAppLauncherItem {
  type: EssRequestType | 'requests_status';
  label: string;
  shortDesc: string;
  accentClass: string;
  Icon: typeof Clock;
}

export const ESS_APPLICATIONS: EssAppLauncherItem[] = [
  {
    type: 'time_log',
    label: 'Time Logs',
    shortDesc: 'Missed clock-in / out correction',
    accentClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900/60',
    Icon: Clock,
  },
  {
    type: 'change_shift',
    label: 'Change Shifts',
    shortDesc: 'Swap or adjust shift window',
    accentClass: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60',
    Icon: CalendarSync,
  },
  {
    type: 'change_day_type',
    label: 'Change Day Types',
    shortDesc: 'Rest day or holiday reclassification',
    accentClass: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-900/60',
    Icon: CalendarDays,
  },
  {
    type: 'official_business',
    label: 'Official Business',
    shortDesc: 'Client visit or field deployment',
    accentClass: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900/60',
    Icon: Briefcase,
  },
  {
    type: 'leave',
    label: 'Leaves',
    shortDesc: 'Vacation, sick, or personal leave',
    accentClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60',
    Icon: Palmtree,
  },
  {
    type: 'overtime',
    label: 'Overtime',
    shortDesc: 'Extra hours or OT-to-offset bank',
    accentClass: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-900/60',
    Icon: CalendarClock,
  },
  {
    type: 'undertime',
    label: 'Undertime',
    shortDesc: 'Early departure or partial hours',
    accentClass: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-900/60',
    Icon: ClockAlert,
  },
  {
    type: 'wfh',
    label: 'Work From Home',
    shortDesc: 'Remote work schedule filing',
    accentClass: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-900/60',
    Icon: Home,
  },
  {
    type: 'offset',
    label: 'Offset Filing',
    shortDesc: 'Use or claim offset credits',
    accentClass: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-900/60',
    Icon: TimerReset,
  },
  {
    type: 'requests_status',
    label: 'My Requests',
    shortDesc: 'Track approval status & remarks',
    accentClass: 'bg-zinc-100 text-zinc-800 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700',
    Icon: ClipboardCheck,
  },
];

export const ESS_REQUEST_LABELS: Record<EssRequestType, string> = {
  time_log: 'Time Log Correction',
  change_shift: 'Change Shift',
  change_day_type: 'Change Day Type',
  official_business: 'Official Business',
  leave: 'Leave Application',
  overtime: 'Overtime',
  undertime: 'Undertime',
  wfh: 'Work From Home',
  offset: 'Offset Filing',
};

export const ESS_SECTION_GUIDES: Record<EssSectionKey, { title: string; description: string }> = {
  applications: {
    title: 'Employee Self-Service Portal',
    description:
      'Review HR announcements, check your Sick, Vacation, and Offset Credit balances, and file time logs, shift changes, WFH, overtime, leaves, or offset requests.',
  },
  requests: {
    title: 'My Requests & Approval Status',
    description:
      'Monitor real-time supervisor approval status, review decision remarks across all filed applications, and cancel pending requests.',
  },
  dtr: {
    title: 'My Daily Time Records (DTR)',
    description:
      'Clock in or out for your active shift and inspect daily attendance logs, regular hours, overtime hours, and verification statuses.',
  },
  timesheet: {
    title: 'My Project Time Sheet',
    description:
      'Record daily hours worked against assigned ERP projects and review your billable and internal work logs.',
  },
  leave_ledger: {
    title: 'My Leave & Offset Credit Ledger',
    description:
      'Inspect earned entitlements, approved leave deductions, banked overtime offset credits, and running balances.',
  },
  loan_ledger: {
    title: 'My Loan Ledger',
    description:
      'Track company equipment or salary loans, remaining balances, monthly payroll amortizations, and installment progress.',
  },
  profile: {
    title: 'My Employee Profile & Deposit Details',
    description:
      'Keep your direct phone, emergency contact, TIN/SSN, direct deposit account, job history, and compliance documents updated.',
  },
  reports: {
    title: 'My Payslips, Tax Statements & Reports',
    description:
      'Download official payslip statements, review registered tax documents, and export your personal attendance and request summary.',
  },
};

export function formatEssRequestSummary(item: EssRequestItem): string {
  if (item.request_type === 'offset') {
    const modeLabel = item.filing_mode === 'earn_credit' ? 'Claim Offset Credit' : 'Use Offset Credit';
    return `${modeLabel} · ${item.hours} hrs (${(item.hours / 8).toFixed(2)} d)${item.credit_reference ? ` · Ref: ${item.credit_reference}` : ''}`;
  }
  if (item.request_type === 'change_shift') {
    return `${item.shift_from || 'Current Shift'} -> ${item.shift_to || 'New Shift'}${item.start_time ? ` (${item.start_time}-${item.end_time})` : ''}`;
  }
  if (item.request_type === 'change_day_type') {
    return `${item.day_type_from || 'Regular Day'} -> ${item.day_type_to || 'Rest Day'}`;
  }
  if (item.request_type === 'time_log') {
    return `${item.filing_mode || 'Time Correction'} · ${item.start_time || '--:--'} to ${item.end_time || '--:--'}`;
  }
  if (item.request_type === 'overtime') {
    return `${item.hours} hrs${item.filing_mode === 'convert_to_offset' ? ' -> Bank as Offset Credit' : ' (Standard OT)'}`;
  }
  if (item.request_type === 'undertime') {
    return `${item.hours} hrs${item.start_time ? ` · Out at ${item.start_time}` : ''}`;
  }
  if (item.request_type === 'leave') {
    return `${item.filing_mode || 'Vacation Leave'} · ${item.days} day(s)`;
  }
  if (item.request_type === 'wfh' || item.request_type === 'official_business') {
    return `${item.days || 1} day(s)${item.location ? ` · ${item.location}` : ''}`;
  }
  return item.reason;
}
