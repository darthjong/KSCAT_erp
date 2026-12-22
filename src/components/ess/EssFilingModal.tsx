import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest } from '../../lib/api';
import type { EmployeeItem, EssRequestType, ShiftScheduleItem } from '../../types/erp';
import { Modal } from '../Modal';
import { ESS_REQUEST_LABELS } from './essConfig';

interface EssFilingModalProps {
  open: boolean;
  initialType: EssRequestType;
  employee: EmployeeItem;
  activeShift: ShiftScheduleItem | null;
  pendingOffsetUseHours: number;
  onClose: () => void;
  onSubmitted: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export function EssFilingModal({
  open,
  initialType,
  employee,
  activeShift,
  pendingOffsetUseHours,
  onClose,
  onSubmitted,
  onNotify,
}: EssFilingModalProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [requestType, setRequestType] = useState<EssRequestType>(initialType);
  const [filingMode, setFilingMode] = useState('standard');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:30');
  const [hours, setHours] = useState('8');
  const [days, setDays] = useState('1');
  const [shiftFrom, setShiftFrom] = useState('');
  const [shiftTo, setShiftTo] = useState('Mid Shift (13:00-21:30)');
  const [dayTypeFrom, setDayTypeFrom] = useState('Rest Day');
  const [dayTypeTo, setDayTypeTo] = useState('Regular Workday');
  const [location, setLocation] = useState('');
  const [creditReference, setCreditReference] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setRequestType(initialType);
    setStartDate(today);
    setEndDate(today);
    setReason('');
    setCreditReference('');
    setShiftFrom(
      activeShift
        ? `${activeShift.shift_name} (${activeShift.start_time}-${activeShift.end_time})`
        : 'Standard Day Shift (09:00-17:30)'
    );

    if (initialType === 'offset') {
      setFilingMode('use_credit');
      setStartTime('09:00');
      setEndTime('17:00');
      setHours('8');
      setDays('1');
      setLocation('');
    } else if (initialType === 'leave') {
      setFilingMode('Vacation Leave');
      setStartTime('09:00');
      setEndTime('17:30');
      setHours('8');
      setDays('1');
      setLocation('');
    } else if (initialType === 'time_log') {
      setFilingMode('Missed Clock-In & Clock-Out');
      setStartTime('09:00');
      setEndTime('17:30');
      setHours('8');
      setDays('1');
      setLocation('');
    } else if (initialType === 'overtime') {
      setFilingMode('standard_ot');
      setStartTime('17:30');
      setEndTime('20:30');
      setHours('3');
      setDays('0.375');
      setLocation('');
    } else if (initialType === 'undertime') {
      setFilingMode('early_out');
      setStartTime('15:00');
      setEndTime('17:30');
      setHours('2.5');
      setDays('0.31');
      setLocation('');
    } else if (initialType === 'wfh') {
      setFilingMode('standard');
      setStartTime('09:00');
      setEndTime('17:30');
      setHours('8');
      setDays('1');
      setLocation('Home Office');
    } else if (initialType === 'official_business') {
      setFilingMode('standard');
      setStartTime('08:30');
      setEndTime('17:30');
      setHours('8');
      setDays('1');
      setLocation('');
    } else {
      setFilingMode('standard');
      setStartTime('13:00');
      setEndTime('21:30');
      setHours('8');
      setDays('1');
      setLocation('');
    }
  }, [open, initialType, activeShift, today]);

  const offsetBalance = Number(employee.offset_balance_hours ?? 0);
  const availableOffset = Math.max(0, Number((offsetBalance - pendingOffsetUseHours).toFixed(2)));
  const vacationBalance = Number(employee.vacation_leave_balance ?? employee.leave_balance_days ?? 15);
  const sickBalance = Number(employee.sick_leave_balance ?? 12);

  function handleOffsetHoursChange(val: string) {
    setHours(val);
    const num = Number(val);
    if (Number.isFinite(num) && num >= 0) {
      setDays((num / 8).toFixed(2));
    }
  }

  function handleOffsetDaysChange(val: string) {
    setDays(val);
    const num = Number(val);
    if (Number.isFinite(num) && num >= 0) {
      setHours((num * 8).toFixed(1));
    }
  }

  function computeLeaveDays(s: string, e: string) {
    if (!s || !e) return;
    const d1 = new Date(`${s}T00:00:00`);
    const d2 = new Date(`${e}T00:00:00`);
    if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime()) || d2 < d1) return;
    const diff = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    setDays(String(diff));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await apiRequest<{ ref: string }>('/api/ess/requests', {
        method: 'POST',
        body: {
          employeeId: employee.id,
          requestType,
          filingMode,
          startDate,
          endDate: endDate || startDate,
          startTime,
          endTime,
          hours: Number(hours) || 0,
          days: Number(days) || 0,
          shiftFrom,
          shiftTo,
          dayTypeFrom,
          dayTypeTo,
          location,
          creditReference,
          reason,
        },
      });
      onNotify(`${ESS_REQUEST_LABELS[requestType]} (${created.ref}) submitted for approval.`);
      onClose();
      await onSubmitted();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to submit ESS application.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`File ${ESS_REQUEST_LABELS[requestType]}`}
      subtitle={`Employee: ${employee.ref} · ${employee.full_name} (${employee.department})`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1">Application Type</label>
            <select
              value={requestType}
              onChange={(e) => {
                const nextType = e.target.value as EssRequestType;
                setRequestType(nextType);
                if (nextType === 'offset') setFilingMode('use_credit');
                else if (nextType === 'leave') setFilingMode('Vacation Leave');
                else if (nextType === 'overtime') setFilingMode('standard_ot');
                else if (nextType === 'time_log') setFilingMode('Missed Clock-In & Clock-Out');
                else setFilingMode('standard');
              }}
              className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
            >
              {(Object.keys(ESS_REQUEST_LABELS) as EssRequestType[]).map((key) => (
                <option key={key} value={key}>
                  {ESS_REQUEST_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          {requestType === 'offset' && (
            <div>
              <label className="block text-xs font-medium mb-1">Offset Action</label>
              <select
                value={filingMode}
                onChange={(e) => setFilingMode(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              >
                <option value="use_credit">Use Offset Credit (Time-Off)</option>
                <option value="earn_credit">Claim / Bank Earned Offset Credit</option>
              </select>
            </div>
          )}

          {requestType === 'leave' && (
            <div>
              <label className="block text-xs font-medium mb-1">Leave Category</label>
              <select
                value={filingMode}
                onChange={(e) => setFilingMode(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              >
                <option value="Vacation Leave">Vacation Leave ({vacationBalance.toFixed(2)} d left)</option>
                <option value="Sick Leave">Sick Leave ({sickBalance.toFixed(2)} d left)</option>
                <option value="Emergency Leave">Emergency Leave</option>
                <option value="Parental Leave">Parental Leave</option>
                <option value="Unpaid Leave">Unpaid Leave</option>
              </select>
            </div>
          )}

          {requestType === 'time_log' && (
            <div>
              <label className="block text-xs font-medium mb-1">Correction Type</label>
              <select
                value={filingMode}
                onChange={(e) => setFilingMode(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              >
                <option value="Missed Clock-In & Clock-Out">Missed Clock-In & Clock-Out</option>
                <option value="Missed Clock-In">Missed Clock-In</option>
                <option value="Missed Clock-Out">Missed Clock-Out</option>
                <option value="Biometric / Timestamp Adjustment">Biometric / Timestamp Adjustment</option>
              </select>
            </div>
          )}

          {requestType === 'overtime' && (
            <div>
              <label className="block text-xs font-medium mb-1">Overtime Credit Treatment</label>
              <select
                value={filingMode}
                onChange={(e) => setFilingMode(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              >
                <option value="standard_ot">Payroll Overtime Pay</option>
                <option value="convert_to_offset">Convert Approved OT into Offset Credit</option>
              </select>
            </div>
          )}
        </div>

        {requestType === 'offset' && (
          <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-zinc-600 dark:text-zinc-400">
              Current Offset Balance:{' '}
              <strong className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                {offsetBalance.toFixed(1)} hrs ({(offsetBalance / 8).toFixed(2)} days)
              </strong>
            </span>
            <span className="text-zinc-600 dark:text-zinc-400">
              Available After Pending:{' '}
              <strong className="font-mono tabular-nums text-orange-700 dark:text-orange-400">
                {availableOffset.toFixed(1)} hrs
              </strong>
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1">
              {requestType === 'time_log' || requestType === 'overtime' || requestType === 'undertime'
                ? 'Effective Date'
                : 'Start Date'}
            </label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                if (endDate < e.target.value) setEndDate(e.target.value);
                if (requestType === 'leave' || requestType === 'wfh' || requestType === 'official_business') {
                  computeLeaveDays(e.target.value, endDate < e.target.value ? e.target.value : endDate);
                }
              }}
              className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">End Date</label>
            <input
              type="date"
              required
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                if (requestType === 'leave' || requestType === 'wfh' || requestType === 'official_business') {
                  computeLeaveDays(startDate, e.target.value);
                }
              }}
              className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
            />
          </div>
        </div>

        {(requestType === 'time_log' ||
          requestType === 'overtime' ||
          requestType === 'undertime' ||
          requestType === 'change_shift' ||
          requestType === 'official_business' ||
          requestType === 'offset') && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">
                {requestType === 'undertime' ? 'Actual Out Time' : 'Start Time'}
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                {requestType === 'undertime' ? 'Shift End Time' : 'End Time'}
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
              />
            </div>
            {requestType === 'offset' ? (
              <div>
                <label className="block text-xs font-medium mb-1">Offset Hours</label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  required
                  value={hours}
                  onChange={(e) => handleOffsetHoursChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
                />
              </div>
            ) : (
              (requestType === 'overtime' || requestType === 'undertime') && (
                <div>
                  <label className="block text-xs font-medium mb-1">Total Hours</label>
                  <input
                    type="number"
                    step="0.25"
                    min="0.25"
                    required
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
                  />
                </div>
              )
            )}
          </div>
        )}

        {requestType === 'offset' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Equivalent Days (8h = 1 day)</label>
              <input
                type="number"
                step="0.125"
                min="0.125"
                value={days}
                onChange={(e) => handleOffsetDaysChange(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Source OT / Reference Date (Optional)</label>
              <input
                type="text"
                value={creditReference}
                onChange={(e) => setCreditReference(e.target.value)}
                placeholder="e.g., OT-BANK-1124 or Weekend Cutover"
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              />
            </div>
          </div>
        )}

        {(requestType === 'leave' || requestType === 'wfh' || requestType === 'official_business') && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Total Days</label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                required
                value={days}
                onChange={(e) => setDays(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
              />
            </div>
            {(requestType === 'wfh' || requestType === 'official_business') && (
              <div>
                <label className="block text-xs font-medium mb-1">
                  {requestType === 'wfh' ? 'Remote Work Address' : 'Destination / Client Site'}
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder={requestType === 'wfh' ? 'Home Office' : 'Client Plant / Field Site'}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </div>
            )}
          </div>
        )}

        {requestType === 'change_shift' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Current Shift</label>
              <input
                type="text"
                value={shiftFrom}
                onChange={(e) => setShiftFrom(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Requested Shift</label>
              <input
                type="text"
                required
                value={shiftTo}
                onChange={(e) => setShiftTo(e.target.value)}
                placeholder="Mid Shift / Night Shift / Early Shift"
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              />
            </div>
          </div>
        )}

        {requestType === 'change_day_type' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Original Day Type</label>
              <select
                value={dayTypeFrom}
                onChange={(e) => setDayTypeFrom(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              >
                <option value="Rest Day">Rest Day</option>
                <option value="Regular Workday">Regular Workday</option>
                <option value="Special Holiday">Special Holiday</option>
                <option value="Regular Holiday">Regular Holiday</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Requested Day Type</label>
              <select
                value={dayTypeTo}
                onChange={(e) => setDayTypeTo(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              >
                <option value="Regular Workday">Regular Workday</option>
                <option value="Rest Day">Rest Day</option>
                <option value="Special Holiday Workday">Special Holiday Workday</option>
                <option value="Compensatory Rest Day">Compensatory Rest Day</option>
              </select>
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium mb-1">Reason / Work Details</label>
          <textarea
            rows={3}
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Describe the purpose, deliverables, or supporting context for supervisor review..."
            className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-orange-700 hover:bg-orange-800 disabled:opacity-50 text-white text-xs font-medium"
          >
            {submitting ? 'Submitting...' : 'Submit Application'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
