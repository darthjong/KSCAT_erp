import { useEffect, useState } from 'react';
import { Award, Briefcase, CalendarClock, CheckCircle2, ShieldCheck, Users, Wallet } from 'lucide-react';
import { apiRequest, can } from '../lib/api';
import { exportTableToCsv } from '../lib/csvExport';
import { formatCurrency, formatDate } from '../lib/format';
import { exportTableToPdf } from '../lib/pdfExport';
import type {
  AttendanceLogItem,
  BenefitEnrollmentItem,
  BenefitPlanItem,
  CandidateItem,
  EmployeeItem,
  EssRequestItem,
  ExpenseReportItem,
  HrAnalyticsSummary,
  HrComplianceItem,
  JobPosting,
  KpiEvaluationItem,
  LeaveRequestItem,
  OnboardingTaskItem,
  PayrollRunItem,
  PayslipItem,
  PermissionMap,
  Project,
  ShiftScheduleItem,
  TimesheetItem,
} from '../types/erp';
import { ErpKpiStrip, type ErpKpiItem } from './ErpKpiStrip';
import { ExportMenu } from './ExportMenu';
import { ConfirmDeleteModal } from './Modal';
import { FeatureGuide, ModuleHeader } from './FeatureGuide';
import { HrComplianceSection } from './hr/HrComplianceSection';
import { HrKpiSection } from './hr/HrKpiSection';
import { HrPayrollBenefitsSection } from './hr/HrPayrollBenefitsSection';
import { HrRecruitmentOnboardingSection } from './hr/HrRecruitmentOnboardingSection';
import { HrStaffSelfServiceSection } from './hr/HrStaffSelfServiceSection';
import { HrTimeLeaveSection } from './hr/HrTimeLeaveSection';

interface HrViewProps {
  permissions: PermissionMap;
  currentUserEmail?: string;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

type HrTab = 'staff' | 'time_leave' | 'payroll' | 'recruitment' | 'kpi' | 'compliance';

const HR_TAB_GUIDES: Record<HrTab, { title: string; description: string }> = {
  staff: {
    title: 'Staff Directory & Self-Service',
    description: 'Browse employee profiles, update staff contracts and roles, and view personal payslips.',
  },
  time_leave: {
    title: 'Time, Attendance & Leave Management',
    description: 'Track daily attendance logs, manage shift schedules, approve leave requests, and log billable project timesheets.',
  },
  payroll: {
    title: 'Payroll Runs, Benefits & Expenses',
    description: 'Process monthly payroll batches, issue payslips, manage employee benefit enrollments, and review expense claims.',
  },
  recruitment: {
    title: 'Recruitment Pipeline & Onboarding',
    description: 'Publish open job postings, evaluate candidates across hiring stages, and track new-hire onboarding checklists.',
  },
  kpi: {
    title: 'KPI Evaluations & Appraisals',
    description: 'Conduct employee performance reviews, score weighted objectives, and track average department ratings.',
  },
  compliance: {
    title: 'HR Compliance & Workforce Analytics',
    description: 'Monitor statutory training/document compliance, headcount turnover, and department payroll metrics.',
  },
};

const EMPTY_ANALYTICS: HrAnalyticsSummary = {
  totalHeadcount: 0,
  activeHeadcount: 0,
  onLeaveCount: 0,
  terminatedCount: 0,
  turnoverRatePct: 0,
  totalAnnualPayroll: 0,
  monthlyPayrollEstimate: 0,
  latestPayrollNet: 0,
  totalOvertimeHours: 0,
  pendingLeaveCount: 0,
  onboardingCompletionPct: 100,
  avgKpiScore: 0,
  complianceRatePct: 100,
  departmentBreakdown: [],
};

export function HrView({ permissions, currentUserEmail, onNotify }: HrViewProps) {
  const [tab, setTab] = useState<HrTab>('staff');
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequestItem[]>([]);
  const [expenseReports, setExpenseReports] = useState<ExpenseReportItem[]>([]);
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [candidates, setCandidates] = useState<CandidateItem[]>([]);
  const [timesheets, setTimesheets] = useState<TimesheetItem[]>([]);
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLogItem[]>([]);
  const [shiftSchedules, setShiftSchedules] = useState<ShiftScheduleItem[]>([]);
  const [payrollRuns, setPayrollRuns] = useState<PayrollRunItem[]>([]);
  const [payslips, setPayslips] = useState<PayslipItem[]>([]);
  const [benefitPlans, setBenefitPlans] = useState<BenefitPlanItem[]>([]);
  const [benefitEnrollments, setBenefitEnrollments] = useState<BenefitEnrollmentItem[]>([]);
  const [onboardingTasks, setOnboardingTasks] = useState<OnboardingTaskItem[]>([]);
  const [kpiEvaluations, setKpiEvaluations] = useState<KpiEvaluationItem[]>([]);
  const [complianceRecords, setComplianceRecords] = useState<HrComplianceItem[]>([]);
  const [essRequests, setEssRequests] = useState<EssRequestItem[]>([]);
  const [analytics, setAnalytics] = useState<HrAnalyticsSummary>(EMPTY_ANALYTICS);
  const [projects, setProjects] = useState<Project[]>([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [loading, setLoading] = useState(true);

  const canWrite = can(permissions, 'hr', 'write');
  const canValidate = can(permissions, 'hr', 'validate');
  const canDelete = can(permissions, 'hr', 'delete');

  const [deleteTarget, setDeleteTarget] = useState<{ url: string; label: string; warning?: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function loadHr() {
    setLoading(true);
    try {
      const [hrRes, projRes] = await Promise.all([
        apiRequest<{
          employees: EmployeeItem[];
          leaveRequests: LeaveRequestItem[];
          expenseReports: ExpenseReportItem[];
          jobs: JobPosting[];
          candidates: CandidateItem[];
          timesheets: TimesheetItem[];
          attendanceLogs?: AttendanceLogItem[];
          shiftSchedules?: ShiftScheduleItem[];
          payrollRuns?: PayrollRunItem[];
          payslips?: PayslipItem[];
          benefitPlans?: BenefitPlanItem[];
          benefitEnrollments?: BenefitEnrollmentItem[];
          onboardingTasks?: OnboardingTaskItem[];
          kpiEvaluations?: KpiEvaluationItem[];
          complianceRecords?: HrComplianceItem[];
          essRequests?: EssRequestItem[];
          analytics?: HrAnalyticsSummary;
        }>('/api/hr'),
        apiRequest<{ projects: Project[] }>('/api/projects').catch(() => ({ projects: [] })),
      ]);
      setEmployees(hrRes.employees ?? []);
      setLeaveRequests(hrRes.leaveRequests ?? []);
      setExpenseReports(hrRes.expenseReports ?? []);
      setJobs(hrRes.jobs ?? []);
      setCandidates(hrRes.candidates ?? []);
      setTimesheets(hrRes.timesheets ?? []);
      setAttendanceLogs(hrRes.attendanceLogs ?? []);
      setShiftSchedules(hrRes.shiftSchedules ?? []);
      setPayrollRuns(hrRes.payrollRuns ?? []);
      setPayslips(hrRes.payslips ?? []);
      setBenefitPlans(hrRes.benefitPlans ?? []);
      setBenefitEnrollments(hrRes.benefitEnrollments ?? []);
      setOnboardingTasks(hrRes.onboardingTasks ?? []);
      setKpiEvaluations(hrRes.kpiEvaluations ?? []);
      setComplianceRecords(hrRes.complianceRecords ?? []);
      setEssRequests(hrRes.essRequests ?? []);
      setAnalytics(hrRes.analytics ?? EMPTY_ANALYTICS);
      setProjects(projRes.projects ?? []);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to load HR data.', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHr();
  }, []);

  function promptDelete(url: string, label: string, warning?: string) {
    setDeleteError('');
    setDeleteTarget({ url, label, warning });
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await apiRequest(deleteTarget.url, { method: 'DELETE' });
      onNotify(`Deleted ${deleteTarget.label}.`);
      setDeleteTarget(null);
      await loadHr();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete record.');
    } finally {
      setDeleting(false);
    }
  }

  const tabs: Array<{ key: HrTab; label: string; Icon: typeof Users }> = [
    { key: 'staff', label: `Staff & Self-Service (${employees.length})`, Icon: Users },
    { key: 'time_leave', label: `Time, Attendance & Leave`, Icon: CalendarClock },
    { key: 'payroll', label: `Payroll & Benefits`, Icon: Wallet },
    { key: 'recruitment', label: `Recruitment & Onboarding`, Icon: Briefcase },
    { key: 'kpi', label: `KPI Evaluation (${kpiEvaluations.length})`, Icon: Award },
    { key: 'compliance', label: `Compliance & Reporting`, Icon: ShieldCheck },
  ];

  function getHrExportPayload() {
    const today = new Date().toISOString().slice(0, 10);
    if (tab === 'staff') {
      return {
        title: 'Staff Directory',
        subtitle: 'Active Personnel, Roles, Departments & Compensation',
        moduleLabel: 'HR · Staff Directory',
        filename: `kscat-hr-staff-${today}`,
        columns: [
          { header: 'Ref', key: 'ref' as keyof EmployeeItem },
          { header: 'Full Name', key: 'full_name' as keyof EmployeeItem },
          { header: 'Department', key: 'department' as keyof EmployeeItem },
          { header: 'Job Title', key: 'job_title' as keyof EmployeeItem },
          { header: 'Email', key: 'email' as keyof EmployeeItem },
          { header: 'Hire Date', format: (e: EmployeeItem) => formatDate(e.hire_date) },
          { header: 'Status', format: (e: EmployeeItem) => e.status.toUpperCase() },
        ],
        rows: employees as unknown[],
      };
    }
    if (tab === 'time_leave') {
      return {
        title: 'Leave Requests Register',
        subtitle: 'Requested Leave Periods & Approval Status',
        moduleLabel: 'HR · Time & Leave',
        filename: `kscat-hr-leave-${today}`,
        columns: [
          { header: 'Employee', key: 'employee_name' as keyof LeaveRequestItem },
          { header: 'Leave Type', key: 'leave_type' as keyof LeaveRequestItem },
          { header: 'Start', format: (l: LeaveRequestItem) => formatDate(l.start_date) },
          { header: 'End', format: (l: LeaveRequestItem) => formatDate(l.end_date) },
          { header: 'Days', format: (l: LeaveRequestItem) => String(l.days) },
          { header: 'Status', format: (l: LeaveRequestItem) => l.status.toUpperCase() },
        ],
        rows: leaveRequests as unknown[],
      };
    }
    if (tab === 'payroll') {
      return {
        title: 'Payroll Runs Register',
        subtitle: 'Batch Payroll Periods, Gross & Net Totals',
        moduleLabel: 'HR · Payroll',
        filename: `kscat-hr-payroll-${today}`,
        columns: [
          { header: 'Ref', key: 'ref' as keyof PayrollRunItem },
          { header: 'Period', key: 'pay_period' as keyof PayrollRunItem },
          { header: 'Employees', format: (r: PayrollRunItem) => String(r.employee_count) },
          { header: 'Gross Total', format: (r: PayrollRunItem) => formatCurrency(r.total_gross) },
          { header: 'Deductions', format: (r: PayrollRunItem) => formatCurrency(r.total_deductions) },
          { header: 'Net Total', format: (r: PayrollRunItem) => formatCurrency(r.total_net) },
          { header: 'Status', format: (r: PayrollRunItem) => r.status.toUpperCase() },
        ],
        rows: payrollRuns as unknown[],
      };
    }
    if (tab === 'recruitment') {
      return {
        title: 'Recruitment Candidates Pipeline',
        subtitle: 'Applicants, Open Positions & Hiring Stage',
        moduleLabel: 'HR · Recruitment',
        filename: `kscat-hr-candidates-${today}`,
        columns: [
          { header: 'Candidate', key: 'full_name' as keyof CandidateItem },
          { header: 'Email', key: 'email' as keyof CandidateItem },
          { header: 'Phone', key: 'phone' as keyof CandidateItem },
          { header: 'Position', key: 'job_title' as keyof CandidateItem },
          { header: 'Stage', format: (c: CandidateItem) => c.stage.toUpperCase() },
        ],
        rows: candidates as unknown[],
      };
    }
    if (tab === 'kpi') {
      return {
        title: 'KPI Evaluations & Appraisals',
        subtitle: 'Employee Performance Scores & Review Periods',
        moduleLabel: 'HR · KPI Evaluation',
        filename: `kscat-hr-kpi-${today}`,
        columns: [
          { header: 'Employee', key: 'employee_name' as keyof KpiEvaluationItem },
          { header: 'Period', key: 'review_period' as keyof KpiEvaluationItem },
          { header: 'Score', format: (k: KpiEvaluationItem) => `${Number(k.overall_score ?? 0).toFixed(1)}` },
          { header: 'Rating', key: 'rating_label' as keyof KpiEvaluationItem },
          { header: 'Evaluator', key: 'evaluator_name' as keyof KpiEvaluationItem },
          { header: 'Status', format: (k: KpiEvaluationItem) => k.status.toUpperCase() },
        ],
        rows: kpiEvaluations as unknown[],
      };
    }
    return {
      title: 'HR Compliance Records',
      subtitle: 'Statutory Certifications, Due Dates & Compliance Status',
      moduleLabel: 'HR · Compliance',
      filename: `kscat-hr-compliance-${today}`,
      columns: [
        { header: 'Ref', key: 'ref' as keyof HrComplianceItem },
        { header: 'Owner', key: 'owner_name' as keyof HrComplianceItem },
        { header: 'Category', key: 'category' as keyof HrComplianceItem },
        { header: 'Document', key: 'title' as keyof HrComplianceItem },
        { header: 'Due Date', format: (c: HrComplianceItem) => (c.due_date ? formatDate(c.due_date) : 'No Due Date') },
        { header: 'Rate %', format: (c: HrComplianceItem) => `${Number(c.compliance_rate ?? 0).toFixed(0)}%` },
        { header: 'Status', format: (c: HrComplianceItem) => c.status.replace(/_/g, ' ').toUpperCase() },
      ],
      rows: complianceRecords as unknown[],
    };
  }

  function handleExportCsv() {
    const payload = getHrExportPayload();
    exportTableToCsv({
      filename: `${payload.filename}.csv`,
      columns: payload.columns as Array<{ header: string; key?: keyof Record<string, unknown>; format?: (row: Record<string, unknown>) => string }>,
      rows: payload.rows as Array<Record<string, unknown>>,
    });
    onNotify(`${payload.title} exported as CSV.`);
  }

  function handleExportPdf() {
    const payload = getHrExportPayload();
    exportTableToPdf({
      title: payload.title,
      subtitle: payload.subtitle,
      moduleLabel: payload.moduleLabel,
      filename: `${payload.filename}.pdf`,
      orientation: 'landscape',
      columns: payload.columns as Array<{ header: string; key?: keyof Record<string, unknown>; format?: (row: Record<string, unknown>) => string }>,
      rows: payload.rows as Array<Record<string, unknown>>,
    });
    onNotify(`${payload.title} exported as PDF.`);
  }

  const hrKpis: ErpKpiItem[] = [
    {
      id: 'headcount',
      label: 'Active Headcount',
      value: String(analytics.activeHeadcount || employees.filter((e) => e.status === 'active').length),
      sublabel: `${analytics.onLeaveCount} on leave · ${analytics.turnoverRatePct.toFixed(1)}% turnover`,
      icon: Users,
      tone: 'accent',
      progressPct:
        analytics.totalHeadcount > 0
          ? (analytics.activeHeadcount / analytics.totalHeadcount) * 100
          : 100,
      active: tab === 'staff',
      onClick: () => setTab('staff'),
    },
    {
      id: 'payroll',
      label: 'Monthly Payroll Est.',
      value: formatCurrency(analytics.monthlyPayrollEstimate),
      sublabel: `Latest net: ${formatCurrency(analytics.latestPayrollNet)}`,
      icon: Wallet,
      tone: 'emerald',
      active: tab === 'payroll',
      onClick: () => setTab('payroll'),
    },
    {
      id: 'pending-leave',
      label: 'Pending Leave',
      value: String(analytics.pendingLeaveCount),
      sublabel: `${analytics.totalOvertimeHours.toFixed(1)} overtime hrs logged`,
      icon: CalendarClock,
      tone: analytics.pendingLeaveCount > 0 ? 'amber' : 'slate',
      active: tab === 'time_leave',
      onClick: () => setTab('time_leave'),
    },
    {
      id: 'kpi-score',
      label: 'Avg KPI Score',
      value: `${Number(analytics.avgKpiScore || 0).toFixed(1)} / 100`,
      sublabel: `${kpiEvaluations.length} appraisals recorded`,
      icon: Award,
      tone: 'sky',
      progressPct: Math.min(100, Number(analytics.avgKpiScore || 0)),
      active: tab === 'kpi',
      onClick: () => setTab('kpi'),
    },
    {
      id: 'compliance',
      label: 'Compliance Rate',
      value: `${Number(analytics.complianceRatePct || 0).toFixed(0)}%`,
      sublabel: `${analytics.onboardingCompletionPct.toFixed(0)}% onboarding complete`,
      icon: CheckCircle2,
      tone: analytics.complianceRatePct >= 90 ? 'emerald' : 'rose',
      progressPct: Number(analytics.complianceRatePct || 0),
      active: tab === 'compliance',
      onClick: () => setTab('compliance'),
    },
  ];

  return (
    <div className="space-y-5">
      <ModuleHeader
        title="Human Resources & Payroll"
        description="Administer employee records, attendance, leave approvals, payroll runs, recruitment pipelines, KPI reviews, and compliance."
      />

      {!loading && <ErpKpiStrip items={hrKpis} />}

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="erp-tab-bar erp-scroll-x inline-flex items-center gap-1 p-1 rounded-xl max-w-full self-start">
          {tabs.map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all ${
                tab === key
                  ? 'erp-tab-active text-zinc-900 dark:text-white'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <ExportMenu onExportCsv={handleExportCsv} onExportPdf={handleExportPdf} />
      </div>

      <FeatureGuide
        title={HR_TAB_GUIDES[tab].title}
        description={HR_TAB_GUIDES[tab].description}
      />

      {loading ? (
        <div className="erp-glass p-8 rounded-2xl text-center text-sm text-zinc-500 dark:text-zinc-400">
          Loading human resources records...
        </div>
      ) : (
        <>
          {tab === 'staff' && (
            <HrStaffSelfServiceSection
              employees={employees}
              payslips={payslips}
              payrollRuns={payrollRuns}
              currentUserEmail={currentUserEmail}
              canWrite={canWrite}
              canDelete={canDelete}
              dateFrom={dateFrom}
              dateTo={dateTo}
              onDateRangeChange={(from, to) => {
                setDateFrom(from);
                setDateTo(to);
              }}
              onRefresh={loadHr}
              onNotify={onNotify}
              onPromptDelete={promptDelete}
            />
          )}

          {tab === 'time_leave' && (
            <HrTimeLeaveSection
              employees={employees}
              attendanceLogs={attendanceLogs}
              shiftSchedules={shiftSchedules}
              leaveRequests={leaveRequests}
              essRequests={essRequests}
              timesheets={timesheets}
              projects={projects}
              canWrite={canWrite}
              canValidate={canValidate}
              canDelete={canDelete}
              dateFrom={dateFrom}
              dateTo={dateTo}
              onDateRangeChange={(from, to) => {
                setDateFrom(from);
                setDateTo(to);
              }}
              onRefresh={loadHr}
              onNotify={onNotify}
              onPromptDelete={promptDelete}
            />
          )}

          {tab === 'payroll' && (
            <HrPayrollBenefitsSection
              employees={employees}
              payrollRuns={payrollRuns}
              payslips={payslips}
              benefitPlans={benefitPlans}
              benefitEnrollments={benefitEnrollments}
              expenseReports={expenseReports}
              canWrite={canWrite}
              canValidate={canValidate}
              canDelete={canDelete}
              dateFrom={dateFrom}
              dateTo={dateTo}
              onDateRangeChange={(from, to) => {
                setDateFrom(from);
                setDateTo(to);
              }}
              onRefresh={loadHr}
              onNotify={onNotify}
              onPromptDelete={promptDelete}
            />
          )}

          {tab === 'recruitment' && (
            <HrRecruitmentOnboardingSection
              employees={employees}
              jobs={jobs}
              candidates={candidates}
              onboardingTasks={onboardingTasks}
              canWrite={canWrite}
              canValidate={canValidate}
              canDelete={canDelete}
              dateFrom={dateFrom}
              dateTo={dateTo}
              onDateRangeChange={(from, to) => {
                setDateFrom(from);
                setDateTo(to);
              }}
              onRefresh={loadHr}
              onNotify={onNotify}
              onPromptDelete={promptDelete}
            />
          )}

          {tab === 'kpi' && (
            <HrKpiSection
              employees={employees}
              kpiEvaluations={kpiEvaluations}
              currentUserEmail={currentUserEmail}
              canWrite={canWrite}
              canValidate={canValidate}
              canDelete={canDelete}
              dateFrom={dateFrom}
              dateTo={dateTo}
              onDateRangeChange={(from, to) => {
                setDateFrom(from);
                setDateTo(to);
              }}
              onRefresh={loadHr}
              onNotify={onNotify}
              onPromptDelete={promptDelete}
            />
          )}

          {tab === 'compliance' && (
            <HrComplianceSection
              analytics={analytics}
              complianceRecords={complianceRecords}
              canWrite={canWrite}
              canDelete={canDelete}
              dateFrom={dateFrom}
              dateTo={dateTo}
              onDateRangeChange={(from, to) => {
                setDateFrom(from);
                setDateTo(to);
              }}
              onRefresh={loadHr}
              onNotify={onNotify}
              onPromptDelete={promptDelete}
            />
          )}
        </>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        itemLabel={deleteTarget?.label ?? ''}
        warning={deleteTarget?.warning}
        loading={deleting}
        error={deleteError}
        onCancel={() => {
          setDeleteTarget(null);
          setDeleteError('');
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
