import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Bell,
  BookOpen,
  CalendarCheck2,
  ClipboardList,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Home,
  LayoutGrid,
  LogIn,
  LogOut,
  Plus,
  Search,
  TimerReset,
  Trash2,
  UserCheck,
  Wallet,
  XCircle,
} from 'lucide-react';
import { apiRequest, can } from '../lib/api';
import { matchesDateRange, overlapsDateRange } from '../lib/dateRange';
import { formatCurrency, formatDate, formatDateTime } from '../lib/format';
import { exportTableToPdf } from '../lib/pdfExport';
import type {
  EssPortalPayload,
  EssRequestItem,
  EssRequestStatus,
  EssRequestType,
  JobHistoryEntry,
  PermissionMap,
  TaxDocumentEntry,
} from '../types/erp';
import { DateRangeFilterToolbar } from './DateRangeFilterToolbar';
import { FeatureGuide, ModuleHeader } from './FeatureGuide';
import { Modal } from './Modal';
import { StatusText } from './StatusText';
import { EssFilingModal } from './ess/EssFilingModal';
import {
  ESS_APPLICATIONS,
  ESS_REQUEST_LABELS,
  ESS_SECTION_GUIDES,
  formatEssRequestSummary,
  type EssSectionKey,
} from './ess/essConfig';
import { downloadPayslipDocument, parseJobHistory, parseTaxDocuments } from './hr/hrHelpers';

interface EmployeeSelfServiceViewProps {
  permissions: PermissionMap;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

const ESS_SIDEBAR_ITEMS: Array<{ key: EssSectionKey; label: string; Icon: typeof LayoutGrid }> = [
  { key: 'applications', label: 'Applications', Icon: LayoutGrid },
  { key: 'requests', label: 'My Requests & Status', Icon: ClipboardList },
  { key: 'dtr', label: 'My Daily Time Records', Icon: Clock },
  { key: 'timesheet', label: 'My Time Sheet', Icon: CalendarCheck2 },
  { key: 'leave_ledger', label: 'My Leave & Offset Ledger', Icon: BookOpen },
  { key: 'loan_ledger', label: 'My Loan Ledger', Icon: Wallet },
  { key: 'profile', label: 'My Profile', Icon: UserCheck },
  { key: 'reports', label: 'My Reports', Icon: FileSpreadsheet },
];

export function EmployeeSelfServiceView({ permissions, onNotify }: EmployeeSelfServiceViewProps) {
  const [section, setSection] = useState<EssSectionKey>('applications');
  const [payload, setPayload] = useState<EssPortalPayload | null>(null);
  const [selectedEmpId, setSelectedEmpId] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(true);

  // Quick Date Range Filter shared across ESS tables
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Filing modal
  const [filingOpen, setFilingOpen] = useState(false);
  const [filingType, setFilingType] = useState<EssRequestType>('offset');

  // Announcement creation (HR writers)
  const [annModal, setAnnModal] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annCategory, setAnnCategory] = useState('Schedule');
  const [annPriority, setAnnPriority] = useState<'normal' | 'high'>('normal');
  const [annMessage, setAnnMessage] = useState('');
  const [savingAnn, setSavingAnn] = useState(false);

  // Requests & Status Filters
  const [reqSearch, setReqSearch] = useState('');
  const [reqTypeFilter, setReqTypeFilter] = useState<'all' | EssRequestType>('all');
  const [reqStatusFilter, setReqStatusFilter] = useState<'all' | EssRequestStatus>('all');

  // Quick DTR Clock-In bar
  const [clockShift, setClockShift] = useState('Standard Day Shift');
  const [clockStatus, setClockStatus] = useState<'present' | 'remote' | 'late'>('present');

  // My Time Sheet form
  const [tsProjId, setTsProjId] = useState('');
  const [tsDate, setTsDate] = useState(new Date().toISOString().slice(0, 10));
  const [tsHours, setTsHours] = useState('8');
  const [tsTask, setTsTask] = useState('');
  const [tsBillable, setTsBillable] = useState(true);
  const [savingTs, setSavingTs] = useState(false);

  // My Profile state
  const [profPhone, setProfPhone] = useState('');
  const [profEmergency, setProfEmergency] = useState('');
  const [profBank, setProfBank] = useState('');
  const [profTaxId, setProfTaxId] = useState('');
  const [jobHistory, setJobHistory] = useState<JobHistoryEntry[]>([]);
  const [taxDocs, setTaxDocs] = useState<TaxDocumentEntry[]>([]);
  const [savingProfile, setSavingProfile] = useState(false);

  const canReadAllStaff = can(permissions, 'hr', 'read');
  const canWriteHr = can(permissions, 'hr', 'write');

  async function loadEss(targetEmpId = selectedEmpId) {
    setLoading(true);
    try {
      const qs = targetEmpId ? `?employeeId=${targetEmpId}` : '';
      const res = await apiRequest<EssPortalPayload>(`/api/ess/me${qs}`);
      setPayload(res);
      setProfPhone(res.employee.phone ?? '');
      setProfEmergency(res.employee.emergency_contact ?? '');
      setProfBank(res.employee.bank_account ?? '');
      setProfTaxId(res.employee.tax_id ?? '');
      setJobHistory(parseJobHistory(res.employee.job_history_json));
      setTaxDocs(parseTaxDocuments(res.employee.tax_documents_json));
      const activeShift = res.shiftSchedules.find((s) => s.status === 'active');
      if (activeShift) {
        setClockShift(activeShift.shift_name);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to load Employee Self-Service portal.', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadEss(selectedEmpId);
  }, [selectedEmpId]);

  const employee = payload?.employee ?? null;
  const announcements = payload?.announcements ?? [];
  const essRequests = payload?.essRequests ?? [];
  const legacyLeaves = payload?.leaveRequests ?? [];
  const attendanceLogs = payload?.attendanceLogs ?? [];
  const shiftSchedules = payload?.shiftSchedules ?? [];
  const timesheets = payload?.timesheets ?? [];
  const payslips = payload?.payslips ?? [];
  const payrollRuns = payload?.payrollRuns ?? [];
  const projects = payload?.projects ?? [];
  const loans = payload?.loans ?? [];
  const leaveLedger = payload?.leaveLedger ?? [];

  const activeShift = shiftSchedules.find((s) => s.status === 'active') ?? null;

  // Combine ESS requests + any legacy HR-only leave requests so My Requests & Status shows everything cleanly
  const combinedRequests = useMemo(() => {
    const legacyMapped: Array<EssRequestItem & { isLegacyLeave?: boolean }> = legacyLeaves.map((lr) => ({
      id: -lr.id,
      ref: lr.ref,
      employee_id: lr.employee_id,
      employee_name: lr.employee_name,
      department: lr.department,
      request_type: 'leave',
      filing_mode: lr.leave_type,
      start_date: lr.start_date,
      end_date: lr.end_date,
      start_time: '',
      end_time: '',
      hours: lr.days * 8,
      days: lr.days,
      shift_from: '',
      shift_to: '',
      day_type_from: '',
      day_type_to: '',
      location: '',
      credit_reference: '',
      reason: lr.reason,
      status: lr.status,
      reviewed_by: lr.reviewed_by,
      reviewed_at: '',
      decision_notes: '',
      created_by_email: '',
      created_at: lr.start_date,
      updated_at: lr.start_date,
      isLegacyLeave: true,
    }));
    const essRows: Array<EssRequestItem & { isLegacyLeave?: boolean }> = essRequests.map((r) => ({ ...r }));
    return [...essRows, ...legacyMapped].sort((a, b) => (b.created_at || b.start_date).localeCompare(a.created_at || a.start_date));
  }, [essRequests, legacyLeaves]);

  const pendingCount = combinedRequests.filter((r) => r.status === 'pending').length;
  const approvedCount = combinedRequests.filter((r) => r.status === 'approved').length;
  const rejectedCount = combinedRequests.filter((r) => r.status === 'rejected').length;
  const cancelledCount = combinedRequests.filter((r) => r.status === 'cancelled').length;

  const pendingOffsetUseHours = essRequests
    .filter((r) => r.request_type === 'offset' && r.filing_mode === 'use_credit' && r.status === 'pending')
    .reduce((acc, r) => acc + (Number(r.hours) || 0), 0);

  const filteredRequests = combinedRequests.filter((r) => {
    if (!overlapsDateRange(r.start_date, r.end_date, dateFrom, dateTo)) return false;
    if (reqTypeFilter !== 'all' && r.request_type !== reqTypeFilter) return false;
    if (reqStatusFilter !== 'all' && r.status !== reqStatusFilter) return false;
    if (!reqSearch.trim()) return true;
    const q = reqSearch.toLowerCase();
    return (
      r.ref.toLowerCase().includes(q) ||
      ESS_REQUEST_LABELS[r.request_type].toLowerCase().includes(q) ||
      r.reason.toLowerCase().includes(q) ||
      (r.location || '').toLowerCase().includes(q) ||
      (r.credit_reference || '').toLowerCase().includes(q)
    );
  });

  const filteredAttendance = attendanceLogs.filter((a) => matchesDateRange(a.work_date, dateFrom, dateTo));
  const filteredTimesheets = timesheets.filter((t) => matchesDateRange(t.work_date, dateFrom, dateTo));
  const filteredLeaveLedger = leaveLedger.filter((l) => matchesDateRange(l.entry_date, dateFrom, dateTo));

  const payrollDateMap = new Map(payrollRuns.map((pr) => [pr.id, pr.pay_date]));
  const filteredPayslips = payslips.filter((p) =>
    matchesDateRange(payrollDateMap.get(p.payroll_run_id) || `${p.pay_period}-01`, dateFrom, dateTo)
  );

  function openFiling(type: EssRequestType) {
    setFilingType(type);
    setFilingOpen(true);
  }

  async function handleCancelRequest(reqItem: EssRequestItem) {
    try {
      await apiRequest(`/api/ess/requests/${reqItem.id}/cancel`, { method: 'POST', body: {} });
      onNotify(`Request ${reqItem.ref} cancelled.`);
      await loadEss(selectedEmpId);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to cancel request.', 'error');
    }
  }

  async function handleClockIn() {
    if (!employee) return;
    try {
      await apiRequest('/api/ess/clock-in', {
        method: 'POST',
        body: { employeeId: employee.id, shiftName: clockShift, status: clockStatus },
      });
      onNotify(`Clocked in for ${employee.full_name}.`);
      await loadEss(selectedEmpId);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to clock in.', 'error');
    }
  }

  async function handleClockOut(logId: number) {
    try {
      await apiRequest(`/api/ess/clock-out/${logId}`, { method: 'POST', body: {} });
      onNotify('Clocked out and calculated hours.');
      await loadEss(selectedEmpId);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to clock out.', 'error');
    }
  }

  async function handleLogTimesheet(e: FormEvent) {
    e.preventDefault();
    if (!employee) return;
    setSavingTs(true);
    try {
      await apiRequest('/api/ess/timesheets', {
        method: 'POST',
        body: {
          employeeId: employee.id,
          projectId: tsProjId ? Number(tsProjId) : null,
          workDate: tsDate,
          hours: Number(tsHours) || 8,
          taskLabel: tsTask,
          billable: tsBillable,
        },
      });
      setTsTask('');
      onNotify('Timesheet entry recorded.');
      await loadEss(selectedEmpId);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save timesheet entry.', 'error');
    } finally {
      setSavingTs(false);
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!employee) return;
    setSavingProfile(true);
    try {
      await apiRequest('/api/ess/profile', {
        method: 'PUT',
        body: {
          employeeId: employee.id,
          phone: profPhone,
          emergencyContact: profEmergency,
          bankAccount: profBank,
          taxId: profTaxId,
          jobHistoryJson: jobHistory,
          taxDocumentsJson: taxDocs,
        },
      });
      onNotify('Your employee self-service profile has been updated.');
      await loadEss(selectedEmpId);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update employee profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePublishAnnouncement(e: FormEvent) {
    e.preventDefault();
    setSavingAnn(true);
    try {
      await apiRequest('/api/hr/announcements', {
        method: 'POST',
        body: { title: annTitle, category: annCategory, priority: annPriority, message: annMessage },
      });
      setAnnModal(false);
      setAnnTitle('');
      setAnnMessage('');
      onNotify('HR announcement published to all employees.');
      await loadEss(selectedEmpId);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to publish announcement.', 'error');
    } finally {
      setSavingAnn(false);
    }
  }

  async function handleDeleteAnnouncement(id: number) {
    try {
      await apiRequest(`/api/hr/announcements/${id}`, { method: 'DELETE' });
      onNotify('Announcement removed.');
      await loadEss(selectedEmpId);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to delete announcement.', 'error');
    }
  }

  function handleExportPersonalPdf() {
    if (!employee) return;
    const today = new Date().toISOString().slice(0, 10);
    exportTableToPdf({
      title: `Employee Self-Service Summary — ${employee.full_name}`,
      subtitle: `${employee.ref} · ${employee.department} · ${employee.job_title || 'Staff Member'}`,
      moduleLabel: 'Employee Self-Service (ESS)',
      filename: `ess-summary-${employee.ref}-${today}.pdf`,
      orientation: 'landscape',
      metadata: [
        { label: 'Employee', value: `${employee.ref} — ${employee.full_name}` },
        { label: 'Department', value: employee.department },
        { label: 'Date Filter', value: dateFrom || dateTo ? `${dateFrom || '...'} to ${dateTo || '...'}` : 'All Dates' },
      ],
      kpis: [
        { label: 'Vacation Leave', value: `${Number(employee.vacation_leave_balance ?? employee.leave_balance_days ?? 0).toFixed(2)} d` },
        { label: 'Sick Leave', value: `${Number(employee.sick_leave_balance ?? 0).toFixed(2)} d` },
        { label: 'Offset Credits', value: `${Number(employee.offset_balance_hours ?? 0).toFixed(1)} hrs`, tone: 'accent' },
        { label: 'Pending Filings', value: String(pendingCount), tone: pendingCount > 0 ? 'warning' : 'positive' },
      ],
      sections: [
        {
          title: `Filed Requests & Status (${filteredRequests.length})`,
          columns: [
            { header: 'Ref', key: 'ref', width: 24 },
            { header: 'Application', format: (r: EssRequestItem) => ESS_REQUEST_LABELS[r.request_type], width: 28 },
            { header: 'Date(s)', format: (r: EssRequestItem) => (r.start_date === r.end_date ? formatDate(r.start_date) : `${formatDate(r.start_date)} -> ${formatDate(r.end_date)}`), width: 32 },
            { header: 'Details', format: (r: EssRequestItem) => formatEssRequestSummary(r) },
            { header: 'Reason', key: 'reason' },
            { header: 'Status', format: (r: EssRequestItem) => r.status.toUpperCase(), width: 20 },
          ],
          rows: filteredRequests,
        },
        {
          title: `Daily Time Records (${filteredAttendance.length})`,
          columns: [
            { header: 'Date', format: (a) => formatDate(a.work_date), width: 24 },
            { header: 'Shift', key: 'shift_name' },
            { header: 'Clock In', key: 'clock_in', width: 18 },
            { header: 'Clock Out', format: (a) => a.clock_out || 'Active', width: 18 },
            { header: 'Regular', align: 'right', format: (a) => `${a.regular_hours.toFixed(2)} h`, width: 18 },
            { header: 'OT', align: 'right', format: (a) => `${a.overtime_hours.toFixed(2)} h`, width: 16 },
            { header: 'Status', format: (a) => a.status.toUpperCase(), width: 20 },
          ],
          rows: filteredAttendance,
        },
      ],
    });
    onNotify('Personal ESS summary PDF downloaded.');
  }

  if (loading && !payload) {
    return (
      <div className="p-8 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-center text-sm text-zinc-500">
        Loading Employee Self-Service portal...
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="p-8 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-center text-sm text-zinc-500">
        Unable to resolve employee profile.
      </div>
    );
  }

  const vacationBal = Number(employee.vacation_leave_balance ?? employee.leave_balance_days ?? 15);
  const sickBal = Number(employee.sick_leave_balance ?? 12);
  const offsetHours = Number(employee.offset_balance_hours ?? 16);
  const initials = employee.full_name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <ModuleHeader
          title="Employee Self-Service Portal (ESS)"
          description="File time logs, shift changes, WFH schedules, leaves, overtime, and offset requests, and track real-time approval status."
        />

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canReadAllStaff && (payload?.employees?.length ?? 0) > 1 && (
            <select
              value={selectedEmpId ?? employee.id}
              onChange={(e) => setSelectedEmpId(Number(e.target.value))}
              aria-label="Inspect employee ESS portal"
              className="px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
            >
              {payload?.employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.ref} — {emp.full_name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => openFiling('wfh')}
            className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Home className="w-3.5 h-3.5" />
            <span>WFH Scheduling</span>
          </button>
          <button
            type="button"
            onClick={() => openFiling('offset')}
            className="px-3.5 py-2 rounded-lg bg-orange-700 hover:bg-orange-800 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <TimerReset className="w-3.5 h-3.5" />
            <span>Offset Filing</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* ESS Left Navigation Rail */}
        <aside className="lg:col-span-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
          <div className="p-5 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100 font-display font-bold text-base flex items-center justify-center shrink-0">
              {initials || 'EM'}
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-sm text-zinc-900 dark:text-zinc-100 truncate">
                {employee.full_name}
              </div>
              <div className="text-xs text-zinc-500 truncate">{employee.job_title || 'Staff Member'}</div>
              <div className="text-[11px] font-mono text-orange-700 dark:text-orange-400 mt-0.5">
                {employee.ref} · {employee.department}
              </div>
            </div>
          </div>

          <nav className="p-2 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1">
            {ESS_SIDEBAR_ITEMS.map(({ key, label, Icon }) => {
              const active = section === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSection(key)}
                  className={`w-full px-3 py-2.5 rounded-lg text-xs font-medium flex items-center justify-between gap-2 text-left transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-orange-50 dark:bg-orange-950/50 text-orange-800 dark:text-orange-300'
                      : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0 truncate">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-orange-600 dark:text-orange-400' : 'text-zinc-400'}`} />
                    <span className="truncate">{label}</span>
                  </span>
                  {key === 'requests' && pendingCount > 0 && (
                    <span className="font-mono tabular-nums text-[11px] text-amber-700 dark:text-amber-400 font-semibold">
                      {pendingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* ESS Main Viewport */}
        <div className="lg:col-span-9 space-y-5 min-w-0">
          <FeatureGuide
            title={ESS_SECTION_GUIDES[section].title}
            description={ESS_SECTION_GUIDES[section].description}
          />

          {/* HOME: ANNOUNCEMENTS + LEAVE & OFFSET BALANCE + APPLICATION LAUNCHER GRID */}
          {section === 'applications' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
                {/* Announcements */}
                <div className="xl:col-span-8 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 border-b border-zinc-100 dark:border-zinc-800 pb-3">
                      <div className="flex items-center gap-2">
                        <Bell className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          Announcements ({announcements.length})
                        </h3>
                      </div>
                      {canWriteHr && (
                        <button
                          type="button"
                          onClick={() => setAnnModal(true)}
                          className="text-xs font-medium text-orange-700 dark:text-orange-400 hover:underline inline-flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Post Announcement</span>
                        </button>
                      )}
                    </div>

                    <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                      {announcements.map((ann) => (
                        <div key={ann.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="text-xs text-zinc-500 flex flex-wrap items-center gap-1.5">
                              <span className="font-mono">{ann.ref}</span>
                              <span aria-hidden="true">·</span>
                              <span>{ann.category}</span>
                              {ann.priority === 'high' && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-medium text-amber-700 dark:text-amber-400">Priority Notice</span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span>{formatDate(ann.created_at)}</span>
                            </div>
                            <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{ann.title}</h4>
                            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">{ann.message}</p>
                          </div>
                          {canWriteHr && (
                            <button
                              type="button"
                              onClick={() => handleDeleteAnnouncement(ann.id)}
                              title="Remove announcement"
                              className="p-1 text-zinc-400 hover:text-red-600 shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                      {announcements.length === 0 && (
                        <p className="py-8 text-center text-xs text-zinc-500">
                          No active HR announcements posted at this time.
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Leave & Offset Balance */}
                <div className="xl:col-span-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
                      <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        Leave & Offset Balance
                      </h3>
                      <button
                        type="button"
                        onClick={() => setSection('leave_ledger')}
                        className="text-xs font-medium text-orange-700 dark:text-orange-400 hover:underline"
                      >
                        Ledger
                      </button>
                    </div>

                    <div className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
                      <div className="py-2.5 flex items-center justify-between">
                        <span className="text-zinc-600 dark:text-zinc-400">Sick Leave</span>
                        <span className="font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-100">
                          {sickBal.toFixed(3)} d
                        </span>
                      </div>
                      <div className="py-2.5 flex items-center justify-between">
                        <span className="text-zinc-600 dark:text-zinc-400">Vacation Leave</span>
                        <span className="font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-100">
                          {vacationBal.toFixed(3)} d
                        </span>
                      </div>
                      <div className="py-2.5 flex items-center justify-between">
                        <span className="text-zinc-600 dark:text-zinc-400">Offset Credits</span>
                        <span className="font-mono tabular-nums font-semibold text-orange-700 dark:text-orange-400">
                          {offsetHours.toFixed(1)} hrs ({(offsetHours / 8).toFixed(2)} d)
                        </span>
                      </div>
                      <div className="py-2.5 flex items-center justify-between">
                        <span className="text-zinc-600 dark:text-zinc-400">Pending Filings</span>
                        <button
                          type="button"
                          onClick={() => setSection('requests')}
                          className="font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400 hover:underline"
                        >
                          {pendingCount} pending
                        </button>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openFiling('offset')}
                    className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-orange-600 text-xs font-medium text-zinc-800 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5"
                  >
                    <TimerReset className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                    <span>File Offset Request</span>
                  </button>
                </div>
              </div>

              {/* Applications Grid (Matches Screenshot Modules + Offset Filing + Status) */}
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Applications</h3>
                  <span className="text-xs text-zinc-500">Select an application to submit a filing or inspect status</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
                  {ESS_APPLICATIONS.map(({ type, label, shortDesc, accentClass, Icon }) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => {
                        if (type === 'requests_status') {
                          setSection('requests');
                        } else {
                          openFiling(type);
                        }
                      }}
                      className="group p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-orange-500/70 dark:hover:border-orange-500/60 bg-zinc-50/40 dark:bg-zinc-950/40 hover:bg-white dark:hover:bg-zinc-900 transition-colors flex flex-col items-center text-center gap-2.5"
                    >
                      <div className={`w-12 h-12 rounded-full border flex items-center justify-center transition-transform group-hover:scale-105 ${accentClass}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{label}</div>
                        <div className="text-[11px] text-zinc-500 mt-0.5 line-clamp-2">{shortDesc}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Recent Requests & Status Preview */}
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
                <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      Recent Filing Status
                    </h3>
                    <p className="text-xs text-zinc-500">
                      Latest leave, overtime, WFH, time log, and offset applications with live approval status.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection('requests')}
                    className="text-xs font-medium text-orange-700 dark:text-orange-400 hover:underline whitespace-nowrap"
                  >
                    View All ({combinedRequests.length})
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-zinc-50 dark:bg-zinc-950 text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                      <tr>
                        <th className="px-4 py-3 font-medium">Ref</th>
                        <th className="px-4 py-3 font-medium">Application</th>
                        <th className="px-4 py-3 font-medium">Effective Date(s)</th>
                        <th className="px-4 py-3 font-medium">Summary</th>
                        <th className="px-4 py-3 font-medium">Status</th>
                        <th className="px-4 py-3 font-medium">Reviewer / Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                      {combinedRequests.slice(0, 6).map((item) => (
                        <tr key={`${item.id}-${item.ref}`} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                          <td className="px-4 py-3 font-mono text-orange-700 dark:text-orange-400 whitespace-nowrap">{item.ref}</td>
                          <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                            {ESS_REQUEST_LABELS[item.request_type]}
                          </td>
                          <td className="px-4 py-3 font-mono whitespace-nowrap">
                            {item.start_date === item.end_date
                              ? formatDate(item.start_date)
                              : `${formatDate(item.start_date)} -> ${formatDate(item.end_date)}`}
                          </td>
                          <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300 max-w-xs truncate">
                            {formatEssRequestSummary(item)}
                          </td>
                          <td className="px-4 py-3">
                            <StatusText status={item.status} />
                          </td>
                          <td className="px-4 py-3 text-zinc-500 max-w-xs truncate">
                            {item.reviewed_by
                              ? `${item.reviewed_by}${item.decision_notes ? ` · ${item.decision_notes}` : ''}`
                              : 'Awaiting supervisor review'}
                          </td>
                        </tr>
                      ))}
                      {combinedRequests.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">
                            No applications filed yet. Click any application card above to submit your first request.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* MY REQUESTS & STATUS */}
          {section === 'requests' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                  <div className="text-xs text-zinc-500">Pending Review</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-1">
                    {pendingCount}
                  </div>
                </div>
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                  <div className="text-xs text-zinc-500">Approved</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                    {approvedCount}
                  </div>
                </div>
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                  <div className="text-xs text-zinc-500">Rejected</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-red-700 dark:text-red-400 mt-1">
                    {rejectedCount}
                  </div>
                </div>
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                  <div className="text-xs text-zinc-500">Cancelled</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-zinc-600 dark:text-zinc-400 mt-1">
                    {cancelledCount}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={reqSearch}
                      onChange={(e) => setReqSearch(e.target.value)}
                      placeholder="Search ref, reason, location..."
                      className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 w-52"
                    />
                  </div>
                  <select
                    value={reqTypeFilter}
                    onChange={(e) => setReqTypeFilter(e.target.value as 'all' | EssRequestType)}
                    className="px-3 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                  >
                    <option value="all">All Application Types</option>
                    {(Object.keys(ESS_REQUEST_LABELS) as EssRequestType[]).map((key) => (
                      <option key={key} value={key}>
                        {ESS_REQUEST_LABELS[key]}
                      </option>
                    ))}
                  </select>
                  <select
                    value={reqStatusFilter}
                    onChange={(e) => setReqStatusFilter(e.target.value as 'all' | EssRequestStatus)}
                    className="px-3 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                  >
                    <option value="all">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => openFiling('offset')}
                  className="px-3.5 py-1.5 rounded-lg bg-orange-700 hover:bg-orange-800 text-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Application</span>
                </button>
              </div>

              <DateRangeFilterToolbar
                scopeLabel="Request Date"
                dateFrom={dateFrom}
                dateTo={dateTo}
                onChange={(from, to) => {
                  setDateFrom(from);
                  setDateTo(to);
                }}
                filteredCount={filteredRequests.length}
                totalCount={combinedRequests.length}
              />

              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-50 dark:bg-zinc-950 text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                    <tr>
                      <th className="px-4 py-3 font-medium">Ref</th>
                      <th className="px-4 py-3 font-medium">Application</th>
                      <th className="px-4 py-3 font-medium">Dates / Time</th>
                      <th className="px-4 py-3 font-medium">Filing Details</th>
                      <th className="px-4 py-3 font-medium">Reason</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium">Approval Trail</th>
                      <th className="px-4 py-3 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {filteredRequests.map((r) => (
                      <tr key={`${r.id}-${r.ref}`} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                        <td className="px-4 py-3 font-mono text-orange-700 dark:text-orange-400 whitespace-nowrap">{r.ref}</td>
                        <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                          {ESS_REQUEST_LABELS[r.request_type]}
                        </td>
                        <td className="px-4 py-3 font-mono whitespace-nowrap">
                          <div>
                            {r.start_date === r.end_date
                              ? formatDate(r.start_date)
                              : `${formatDate(r.start_date)} -> ${formatDate(r.end_date)}`}
                          </div>
                          {(r.start_time || r.end_time) && (
                            <div className="text-[11px] text-zinc-500">
                              {r.start_time || '--:--'} - {r.end_time || '--:--'}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">{formatEssRequestSummary(r)}</td>
                        <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400 max-w-xs">{r.reason}</td>
                        <td className="px-4 py-3">
                          <StatusText status={r.status} />
                        </td>
                        <td className="px-4 py-3 text-[11px] text-zinc-500">
                          {r.reviewed_by ? (
                            <div>
                              <div className="font-medium text-zinc-700 dark:text-zinc-300">{r.reviewed_by}</div>
                              {r.reviewed_at && <div>{formatDateTime(r.reviewed_at)}</div>}
                              {r.decision_notes && <div className="text-zinc-500">{r.decision_notes}</div>}
                            </div>
                          ) : (
                            'Pending supervisor'
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {r.status === 'pending' && r.id > 0 && (
                            <button
                              type="button"
                              onClick={() => handleCancelRequest(r)}
                              className="text-red-700 dark:text-red-400 hover:underline inline-flex items-center gap-1 font-medium"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Cancel</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {filteredRequests.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-4 py-8 text-center text-zinc-500">
                          No requests match the selected filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* MY DAILY TIME RECORDS (DTR) */}
          {section === 'dtr' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Self-Service Attendance Clock
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    {activeShift
                      ? `Assigned Shift: ${activeShift.shift_name} (${activeShift.start_time}-${activeShift.end_time} · ${activeShift.work_days})`
                      : 'Record daily clock-in or file a missed log correction.'}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={clockShift}
                    onChange={(e) => setClockShift(e.target.value)}
                    placeholder="Shift name"
                    className="px-3 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 w-44"
                  />
                  <select
                    value={clockStatus}
                    onChange={(e) => setClockStatus(e.target.value as 'present' | 'remote' | 'late')}
                    className="px-3 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  >
                    <option value="present">On-Site Present</option>
                    <option value="remote">Remote / WFH</option>
                    <option value="late">Late Arrival</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleClockIn}
                    className="px-3.5 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Clock In</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openFiling('time_log')}
                    className="px-3.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium hover:border-orange-600"
                  >
                    File Time Log Correction
                  </button>
                </div>
              </div>

              <DateRangeFilterToolbar
                scopeLabel="Work Date"
                dateFrom={dateFrom}
                dateTo={dateTo}
                onChange={(from, to) => {
                  setDateFrom(from);
                  setDateTo(to);
                }}
                filteredCount={filteredAttendance.length}
                totalCount={attendanceLogs.length}
              />

              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-50 dark:bg-zinc-950 text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                    <tr>
                      <th className="px-4 py-3 font-medium">Work Date</th>
                      <th className="px-4 py-3 font-medium">Shift</th>
                      <th className="px-4 py-3 font-medium">Clock In / Out</th>
                      <th className="px-4 py-3 font-medium text-right">Regular</th>
                      <th className="px-4 py-3 font-medium text-right">Overtime</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium">Notes</th>
                      <th className="px-4 py-3 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {filteredAttendance.map((a) => (
                      <tr key={a.id}>
                        <td className="px-4 py-3 font-mono">{formatDate(a.work_date)}</td>
                        <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">{a.shift_name}</td>
                        <td className="px-4 py-3 font-mono tabular-nums">
                          {a.clock_in} → {a.clock_out || 'Active Shift'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{a.regular_hours.toFixed(2)} h</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                          {a.overtime_hours > 0 ? `+${a.overtime_hours.toFixed(2)} h` : '0.00 h'}
                        </td>
                        <td className="px-4 py-3">
                          <StatusText status={a.status} />
                        </td>
                        <td className="px-4 py-3 text-zinc-500 max-w-xs truncate">{a.notes || '-'}</td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {!a.clock_out && (
                            <button
                              type="button"
                              onClick={() => handleClockOut(a.id)}
                              className="text-orange-700 dark:text-orange-400 font-medium inline-flex items-center gap-1 hover:underline"
                            >
                              <LogOut className="w-3 h-3" />
                              <span>Clock Out</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {filteredAttendance.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-4 py-8 text-center text-zinc-500">
                          {dateFrom || dateTo
                            ? 'No daily time records match the selected date range.'
                            : 'No daily time records logged yet. Use Clock In above to begin.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* MY TIME SHEET */}
          {section === 'timesheet' && (
            <div className="space-y-4">
              <form
                onSubmit={handleLogTimesheet}
                className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
              >
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">Project (Optional)</label>
                  <select
                    value={tsProjId}
                    onChange={(e) => setTsProjId(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  >
                    <option value="">Internal / Non-Project</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.ref} — {p.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Work Date</label>
                  <input
                    type="date"
                    required
                    value={tsDate}
                    onChange={(e) => setTsDate(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Hours</label>
                  <input
                    type="number"
                    step="0.25"
                    min="0.25"
                    required
                    value={tsHours}
                    onChange={(e) => setTsHours(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
                  />
                </div>
                <div className="sm:col-span-2 flex items-end gap-2">
                  <div className="flex-1">
                    <label className="block text-xs font-medium mb-1">Task Description</label>
                    <input
                      type="text"
                      required
                      value={tsTask}
                      onChange={(e) => setTsTask(e.target.value)}
                      placeholder="Delivered activity or milestone..."
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                  </div>
                  <label className="flex items-center gap-1.5 text-xs pb-2 whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={tsBillable}
                      onChange={(e) => setTsBillable(e.target.checked)}
                    />
                    <span>Billable</span>
                  </label>
                  <button
                    type="submit"
                    disabled={savingTs}
                    className="px-3.5 py-1.5 rounded-lg bg-orange-700 hover:bg-orange-800 disabled:opacity-50 text-white text-xs font-medium whitespace-nowrap"
                  >
                    {savingTs ? 'Saving...' : 'Log Hours'}
                  </button>
                </div>
              </form>

              <DateRangeFilterToolbar
                scopeLabel="Work Date"
                dateFrom={dateFrom}
                dateTo={dateTo}
                onChange={(from, to) => {
                  setDateFrom(from);
                  setDateTo(to);
                }}
                filteredCount={filteredTimesheets.length}
                totalCount={timesheets.length}
              />

              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-50 dark:bg-zinc-950 text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                    <tr>
                      <th className="px-4 py-3 font-medium">Date</th>
                      <th className="px-4 py-3 font-medium">Project</th>
                      <th className="px-4 py-3 font-medium">Task</th>
                      <th className="px-4 py-3 font-medium">Billing</th>
                      <th className="px-4 py-3 font-medium text-right">Hours</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {filteredTimesheets.map((ts) => (
                      <tr key={ts.id}>
                        <td className="px-4 py-3 font-mono">{formatDate(ts.work_date)}</td>
                        <td className="px-4 py-3">
                          {ts.project_ref ? `${ts.project_ref} — ${ts.project_title}` : 'Internal Operations'}
                        </td>
                        <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">{ts.task_label}</td>
                        <td className="px-4 py-3">
                          <span className={ts.billable ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-zinc-500'}>
                            {ts.billable ? 'Billable' : 'Non-Billable'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-medium">{ts.hours.toFixed(2)} h</td>
                      </tr>
                    ))}
                    {filteredTimesheets.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-zinc-500">
                          No project timesheet logs recorded for this period.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* MY LEAVE & OFFSET LEDGER */}
          {section === 'leave_ledger' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                  <div className="text-xs text-zinc-500">Vacation Leave Balance</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-zinc-900 dark:text-zinc-100 mt-1">
                    {vacationBal.toFixed(3)} d
                  </div>
                </div>
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                  <div className="text-xs text-zinc-500">Sick Leave Balance</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-zinc-900 dark:text-zinc-100 mt-1">
                    {sickBal.toFixed(3)} d
                  </div>
                </div>
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs text-zinc-500">Offset Credit Balance</div>
                    <div className="text-2xl font-bold font-mono tabular-nums text-orange-700 dark:text-orange-400 mt-1">
                      {offsetHours.toFixed(1)} hrs
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openFiling('offset')}
                    className="px-3 py-1.5 rounded-lg bg-orange-700 hover:bg-orange-800 text-white text-xs font-medium whitespace-nowrap"
                  >
                    File Offset
                  </button>
                </div>
              </div>

              <DateRangeFilterToolbar
                scopeLabel="Entry Date"
                dateFrom={dateFrom}
                dateTo={dateTo}
                onChange={(from, to) => {
                  setDateFrom(from);
                  setDateTo(to);
                }}
                filteredCount={filteredLeaveLedger.length}
                totalCount={leaveLedger.length}
              />

              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-50 dark:bg-zinc-950 text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                    <tr>
                      <th className="px-4 py-3 font-medium">Entry Date</th>
                      <th className="px-4 py-3 font-medium">Credit Type</th>
                      <th className="px-4 py-3 font-medium">Source Ref</th>
                      <th className="px-4 py-3 font-medium text-right">Hours Δ</th>
                      <th className="px-4 py-3 font-medium text-right">Days Δ</th>
                      <th className="px-4 py-3 font-medium text-right">Balance After</th>
                      <th className="px-4 py-3 font-medium">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {filteredLeaveLedger.map((row) => (
                      <tr key={row.id}>
                        <td className="px-4 py-3 font-mono">{formatDate(row.entry_date)}</td>
                        <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">{row.leave_type}</td>
                        <td className="px-4 py-3 font-mono text-orange-700 dark:text-orange-400">{row.source_ref || '-'}</td>
                        <td
                          className={`px-4 py-3 text-right font-mono tabular-nums ${
                            row.delta_hours >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                          }`}
                        >
                          {row.delta_hours >= 0 ? `+${row.delta_hours.toFixed(1)}` : row.delta_hours.toFixed(1)} h
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {row.delta_days >= 0 ? `+${row.delta_days.toFixed(2)}` : row.delta_days.toFixed(2)} d
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">
                          {row.leave_type === 'Offset Credit' ? `${row.balance_after.toFixed(1)} h` : `${row.balance_after.toFixed(2)} d`}
                        </td>
                        <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">{row.remarks}</td>
                      </tr>
                    ))}
                    {filteredLeaveLedger.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-zinc-500">
                          No leave or offset credit ledger movements match the selected range.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* MY LOAN LEDGER */}
          {section === 'loan_ledger' && (
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-x-auto">
              <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Active & Historical Employee Loans ({loans.length})
                  </h3>
                  <p className="text-xs text-zinc-500">
                    Salary advances, equipment financing, and monthly payroll deduction progress.
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-zinc-500">Outstanding Principal</div>
                  <div className="text-base font-bold font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                    {formatCurrency(loans.reduce((acc, l) => acc + (Number(l.remaining_balance) || 0), 0))}
                  </div>
                </div>
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-50 dark:bg-zinc-950 text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                  <tr>
                    <th className="px-4 py-3 font-medium">Ref</th>
                    <th className="px-4 py-3 font-medium">Loan Type</th>
                    <th className="px-4 py-3 font-medium">Start Date</th>
                    <th className="px-4 py-3 font-medium text-right">Principal</th>
                    <th className="px-4 py-3 font-medium text-right">Monthly Deduction</th>
                    <th className="px-4 py-3 font-medium text-right">Installments</th>
                    <th className="px-4 py-3 font-medium text-right">Remaining Balance</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {loans.map((ln) => (
                    <tr key={ln.id}>
                      <td className="px-4 py-3 font-mono text-orange-700 dark:text-orange-400">{ln.ref}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-zinc-900 dark:text-zinc-100">{ln.loan_type}</div>
                        {ln.notes && <div className="text-[11px] text-zinc-500">{ln.notes}</div>}
                      </td>
                      <td className="px-4 py-3 font-mono">{formatDate(ln.start_date)}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCurrency(ln.principal_amount)}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCurrency(ln.monthly_amortization)}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {ln.installments_paid} / {ln.total_installments}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">
                        {formatCurrency(ln.remaining_balance)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusText status={ln.status} />
                      </td>
                    </tr>
                  ))}
                  {loans.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-zinc-500">
                        No company loans or salary advances are active on your account.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* MY PROFILE */}
          {section === 'profile' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <form
                onSubmit={handleSaveProfile}
                className="p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Contact & Payroll Deposit Details
                  </h3>
                  <StatusText status={employee.status} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Phone Number</label>
                    <input
                      type="text"
                      value={profPhone}
                      onChange={(e) => setProfPhone(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Tax ID (TIN / SSN)</label>
                    <input
                      type="text"
                      value={profTaxId}
                      onChange={(e) => setProfTaxId(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Direct Deposit Account</label>
                  <input
                    type="text"
                    value={profBank}
                    onChange={(e) => setProfBank(e.target.value)}
                    placeholder="Bank Name · Account •••• 1234"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Emergency Contact</label>
                  <input
                    type="text"
                    value={profEmergency}
                    onChange={(e) => setProfEmergency(e.target.value)}
                    placeholder="Name · Phone · Relationship"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-4 py-2 rounded-lg bg-orange-700 hover:bg-orange-800 disabled:opacity-50 text-white text-xs font-medium"
                  >
                    {savingProfile ? 'Saving...' : 'Save Self-Service Details'}
                  </button>
                </div>
              </form>

              <div className="p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-4">
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 border-b border-zinc-100 dark:border-zinc-800 pb-3">
                  Employment History & Assigned Shifts
                </h3>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                    <span>Hire Date</span>
                    <span className="font-mono text-zinc-900 dark:text-zinc-100">{formatDate(employee.hire_date)}</span>
                  </div>
                  <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                    <span>Employment Type</span>
                    <span className="text-zinc-900 dark:text-zinc-100">{employee.employment_type || 'Full-Time'}</span>
                  </div>
                  {activeShift && (
                    <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                      <span>Active Shift</span>
                      <span className="font-mono text-zinc-900 dark:text-zinc-100">
                        {activeShift.shift_name} ({activeShift.start_time}-{activeShift.end_time})
                      </span>
                    </div>
                  )}
                </div>
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800 border-t border-zinc-100 dark:border-zinc-800 pt-2">
                  {jobHistory.map((jh, idx) => (
                    <div key={idx} className="py-2 text-xs">
                      <div className="font-medium text-zinc-900 dark:text-zinc-100">{jh.role}</div>
                      <div className="text-[11px] text-zinc-500">
                        {jh.department} · {jh.startDate} → {jh.endDate}
                      </div>
                    </div>
                  ))}
                  {jobHistory.length === 0 && (
                    <p className="py-3 text-xs text-zinc-500">Current role: {employee.job_title || 'Staff Member'} ({employee.department}).</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* MY REPORTS & PAYSLIPS */}
          {section === 'reports' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <DateRangeFilterToolbar
                  scopeLabel="Payslip Pay Date"
                  dateFrom={dateFrom}
                  dateTo={dateTo}
                  onChange={(from, to) => {
                    setDateFrom(from);
                    setDateTo(to);
                  }}
                  filteredCount={filteredPayslips.length}
                  totalCount={payslips.length}
                />
                <button
                  type="button"
                  onClick={handleExportPersonalPdf}
                  className="px-4 py-2 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export My ESS PDF Report</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 border-b border-zinc-100 dark:border-zinc-800 pb-3">
                    My Payslips ({filteredPayslips.length})
                  </h3>
                  <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {filteredPayslips.map((slip) => (
                      <div key={slip.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <div className="font-medium text-zinc-900 dark:text-zinc-100">
                            <span className="font-mono text-orange-700 dark:text-orange-400 mr-2">{slip.ref}</span>
                            Period {slip.pay_period}
                          </div>
                          <div className="text-[11px] text-zinc-500 font-mono tabular-nums">
                            Gross {formatCurrency(slip.gross_pay)} · Net {formatCurrency(slip.net_pay)}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <StatusText status={slip.status} />
                          <button
                            type="button"
                            onClick={() => downloadPayslipDocument(slip)}
                            className="px-2.5 py-1 rounded border border-zinc-300 dark:border-zinc-700 text-xs font-medium inline-flex items-center gap-1 hover:border-orange-600"
                          >
                            <Download className="w-3 h-3" />
                            <span>Download</span>
                          </button>
                        </div>
                      </div>
                    ))}
                    {filteredPayslips.length === 0 && (
                      <p className="py-6 text-center text-xs text-zinc-500">
                        No payslips issued for the selected date range yet.
                      </p>
                    )}
                  </div>
                </div>

                <div className="p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 border-b border-zinc-100 dark:border-zinc-800 pb-3">
                    Tax & Eligibility Statements ({taxDocs.length})
                  </h3>
                  <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {taxDocs.map((doc, idx) => (
                      <div key={idx} className="py-2.5 flex items-start gap-2 text-xs">
                        <FileText className="w-4 h-4 text-orange-700 dark:text-orange-400 mt-0.5 shrink-0" />
                        <div>
                          <div className="font-medium text-zinc-900 dark:text-zinc-100">{doc.title}</div>
                          <div className="text-[11px] text-zinc-500">
                            {doc.formType} · Year {doc.year} · {doc.status} · {doc.uploadedAt}
                          </div>
                        </div>
                      </div>
                    ))}
                    {taxDocs.length === 0 && (
                      <p className="py-6 text-center text-xs text-zinc-500">
                        No tax compliance statements uploaded to your profile yet.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ESS Application Filing Modal (All 9 Types incl. Offset Filing) */}
      <EssFilingModal
        open={filingOpen}
        initialType={filingType}
        employee={employee}
        activeShift={activeShift}
        pendingOffsetUseHours={pendingOffsetUseHours}
        onClose={() => setFilingOpen(false)}
        onSubmitted={() => loadEss(selectedEmpId)}
        onNotify={onNotify}
      />

      {/* HR Announcement Modal (HR Writers Only) */}
      <Modal
        open={annModal}
        onClose={() => setAnnModal(false)}
        title="Post Company Announcement"
        subtitle="Announcements are displayed immediately on the Employee Self-Service portal for all staff."
      >
        <form onSubmit={handlePublishAnnouncement} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Announcement Title</label>
            <input
              type="text"
              required
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="e.g., Holiday Schedule & Offset Filing Deadline"
              className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select
                value={annCategory}
                onChange={(e) => setAnnCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              >
                <option value="Schedule">Schedule</option>
                <option value="Policy">Policy</option>
                <option value="Payroll">Payroll</option>
                <option value="General">General</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Priority</label>
              <select
                value={annPriority}
                onChange={(e) => setAnnPriority(e.target.value as 'normal' | 'high')}
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              >
                <option value="normal">Normal</option>
                <option value="high">High Priority</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Message</label>
            <textarea
              rows={4}
              required
              value={annMessage}
              onChange={(e) => setAnnMessage(e.target.value)}
              placeholder="Enter announcement details for all employees..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAnnModal(false)}
              className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingAnn}
              className="px-4 py-2 rounded-lg bg-orange-700 hover:bg-orange-800 disabled:opacity-50 text-white text-xs font-medium"
            >
              {savingAnn ? 'Publishing...' : 'Publish Announcement'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
