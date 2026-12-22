import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Check, Copy, Plus, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { copyToClipboard } from '../../lib/cloudflareSql';
import type { EventGuestForm } from '../../types/erp';
import { AnimatedTelemetryBackground } from './AnimatedTelemetryBackground';
import { ClientInformationSheet, parseGuestFormFields } from './ClientInformationSheet';

interface QueuedGuestSubmission {
  id: string;
  localRef: string;
  responses: Record<string, string>;
  queuedAt: string;
}

function readOfflineQueue(storageKey: string): QueuedGuestSubmission[] {
  try {
    const raw = window.localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeOfflineQueue(storageKey: string, items: QueuedGuestSubmission[]) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(items));
  } catch {
    // ignore quota/storage errors
  }
}

interface GuestFormKioskPageProps {
  slug: string;
}

export function GuestFormKioskPage({ slug }: GuestFormKioskPageProps) {
  const [form, setForm] = useState<EventGuestForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [values, setValues] = useState<Record<string, string>>({
    date: new Date().toISOString().slice(0, 10),
  });
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [submittedOffline, setSubmittedOffline] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const queueKey = `kscat_guest_form_queue_${slug}`;
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [queuedCount, setQueuedCount] = useState<number>(() =>
    typeof window !== 'undefined' ? readOfflineQueue(queueKey).length : 0
  );
  const [syncingQueue, setSyncingQueue] = useState(false);
  const [syncNotice, setSyncNotice] = useState('');

  const flushOfflineQueue = useCallback(async () => {
    const items = readOfflineQueue(queueKey);
    if (items.length === 0 || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
    setSyncingQueue(true);
    const remaining: QueuedGuestSubmission[] = [];
    let synced = 0;
    for (const item of items) {
      try {
        await apiRequest(`/api/public/guest-forms/${encodeURIComponent(slug)}/submit`, {
          method: 'POST',
          body: { responses: item.responses },
          skipAuthCheck: true,
        });
        synced += 1;
      } catch {
        remaining.push(item);
      }
    }
    writeOfflineQueue(queueKey, remaining);
    setQueuedCount(remaining.length);
    setSyncingQueue(false);
    if (synced > 0) {
      setSyncNotice(`Synced ${synced} offline registration${synced === 1 ? '' : 's'} to CRM.`);
      window.setTimeout(() => setSyncNotice(''), 4500);
    }
  }, [queueKey, slug]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void flushOfflineQueue();
    };
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    if (navigator.onLine) {
      void flushOfflineQueue();
    }
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [flushOfflineQueue]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const cacheKey = `kscat_guest_form_cache_${slug}`;
    apiRequest<{ form: EventGuestForm }>(`/api/public/guest-forms/${encodeURIComponent(slug)}`, {
      skipAuthCheck: true,
    })
      .then((res) => {
        if (!active) return;
        setForm(res.form);
        try {
          window.localStorage.setItem(cacheKey, JSON.stringify(res.form));
        } catch {
          // ignore cache error
        }
        setValues({ date: new Date().toISOString().slice(0, 10) });
      })
      .catch((err) => {
        if (!active) return;
        try {
          const cached = window.localStorage.getItem(cacheKey);
          if (cached) {
            setForm(JSON.parse(cached) as EventGuestForm);
            setValues({ date: new Date().toISOString().slice(0, 10) });
            return;
          }
        } catch {
          // fall through to error
        }
        setError(err instanceof Error ? err.message : 'Unable to load guest registration form.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSubmitting(true);
    setError('');
    setSubmittedOffline(false);

    const queueLocally = () => {
      const localRef = `OFFLINE-${String(Date.now()).slice(-5)}`;
      const current = readOfflineQueue(queueKey);
      const next: QueuedGuestSubmission[] = [
        ...current,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          localRef,
          responses: values,
          queuedAt: new Date().toISOString(),
        },
      ];
      writeOfflineQueue(queueKey, next);
      setQueuedCount(next.length);
      setSubmittedOffline(true);
      setSubmittedRef(localRef);
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      queueLocally();
      setSubmitting(false);
      return;
    }

    try {
      const res = await apiRequest<{ ok: boolean; ref: string }>(
        `/api/public/guest-forms/${encodeURIComponent(slug)}/submit`,
        {
          method: 'POST',
          body: { responses: values },
          skipAuthCheck: true,
        }
      );
      setSubmittedRef(res.ref);
    } catch (err) {
      // Fall back to offline queue on network failures so trade-show entries are never lost
      if (err instanceof TypeError || (err instanceof Error && /fetch|network|offline/i.test(err.message))) {
        queueLocally();
      } else {
        setError(err instanceof Error ? err.message : 'Failed to submit form.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  function resetForNextGuest() {
    setSubmittedRef(null);
    setCopiedRef(false);
    setError('');
    setValues({ date: new Date().toISOString().slice(0, 10) });
  }

  async function handleCopyRef() {
    if (!submittedRef) return;
    const ok = await copyToClipboard(submittedRef);
    if (ok) {
      setCopiedRef(true);
      window.setTimeout(() => setCopiedRef(false), 1800);
    }
  }

  const accentColor = form?.title_color || '#f59e0b';
  const secondaryColor = form?.date_color || '#38bdf8';

  if (loading) {
    return (
      <div className="relative min-h-screen overflow-hidden flex items-center justify-center p-6">
        <AnimatedTelemetryBackground accentColor="#f59e0b" secondaryColor="#38bdf8" />
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative z-10 flex flex-col items-center gap-3 rounded-2xl border border-white/15 bg-slate-950/60 backdrop-blur-xl px-8 py-6 text-slate-100"
        >
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 1.1, ease: 'linear' }}
            className="w-7 h-7 rounded-full border-2 border-white/20 border-t-sky-400"
          />
          <span className="text-xs font-medium tracking-wide text-slate-300">
            Loading event registration...
          </span>
        </motion.div>
      </div>
    );
  }

  if (!form) {
    return (
      <div className="relative min-h-screen overflow-hidden flex items-center justify-center p-6">
        <AnimatedTelemetryBackground accentColor="#f59e0b" secondaryColor="#38bdf8" />
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative z-10 max-w-md w-full bg-white/95 backdrop-blur-xl border border-white/50 rounded-2xl p-7 text-center space-y-4 shadow-2xl"
        >
          <h1 className="font-display text-lg font-bold text-zinc-900">Event Form Unavailable</h1>
          <p className="text-xs text-zinc-600 leading-relaxed">
            {error || 'This guest registration form is inactive or not found.'}
          </p>
          <a
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to ERP Sign In</span>
          </a>
        </motion.div>
      </div>
    );
  }

  const fields = parseGuestFormFields(form.fields_json);

  return (
    <div className="relative min-h-screen overflow-x-hidden py-7 sm:py-10 px-4">
      <AnimatedTelemetryBackground
        accentColor={accentColor}
        secondaryColor={secondaryColor}
        celebrate={Boolean(submittedRef)}
      />

      <div className="relative z-10 max-w-[820px] mx-auto space-y-5">
        {/* Clean Minimal Top Bar */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="flex items-center justify-between gap-4 text-xs text-slate-300/90"
        >
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="font-medium tracking-wide whitespace-nowrap">
              Event Guest Registration
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                isOnline
                  ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                  : 'border-amber-400/40 bg-amber-500/20 text-amber-200'
              }`}
            >
              {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {isOnline ? 'Online' : 'Offline Mode'}
            </span>
            {queuedCount > 0 && (
              <button
                type="button"
                onClick={() => void flushOfflineQueue()}
                disabled={!isOnline || syncingQueue}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border border-sky-400/40 bg-sky-500/20 text-sky-100 hover:bg-sky-500/30 disabled:opacity-60"
              >
                <RefreshCw className={`w-3 h-3 ${syncingQueue ? 'animate-spin' : ''}`} />
                <span>{queuedCount} queued · {syncingQueue ? 'Syncing...' : 'Sync Now'}</span>
              </button>
            )}
          </div>
          <a
            href="/"
            className="text-slate-200 hover:text-white transition-colors underline underline-offset-4 decoration-white/30 hover:decoration-white whitespace-nowrap shrink-0"
          >
            Staff Sign In
          </a>
        </motion.div>

        <AnimatePresence mode="wait">
          {syncNotice && (
            <motion.div
              key="sync-notice"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-400/35 backdrop-blur-md text-xs text-emerald-100"
            >
              {syncNotice}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {error && (
            <motion.div
              key="form-error"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="p-3.5 rounded-xl bg-red-500/15 border border-red-400/35 backdrop-blur-md text-xs text-red-100"
            >
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {submittedRef ? (
            <motion.div
              key="submitted-state"
              initial={{ opacity: 0, scale: 0.94, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -12 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="bg-white/95 backdrop-blur-xl border border-white/60 rounded-2xl p-8 sm:p-10 text-center space-y-5 shadow-[0_28px_80px_-20px_rgba(2,8,23,0.58)]"
            >
              <div className="mx-auto w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                <svg viewBox="0 0 36 36" className="w-9 h-9 text-emerald-600" fill="none">
                  <motion.path
                    d="M8 18.5L15 25.5L28 11.5"
                    stroke="currentColor"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.55, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
                  />
                </svg>
              </div>

              <div className="space-y-1.5">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-zinc-900">
                  Thank you for visiting {form.event_name}
                </h2>
                <p className="text-xs sm:text-sm text-zinc-600 max-w-md mx-auto leading-relaxed">
                  {submittedOffline
                    ? 'You are currently offline. This registration is safely saved on this device and will sync automatically when Wi-Fi returns.'
                    : 'Your registration has been recorded successfully. Keep your reference code below for fast follow-up.'}
                </p>
              </div>

              <div className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-2.5">
                <span className="text-[11px] font-medium text-zinc-500">Reference</span>
                <span className="font-mono tabular-nums text-sm font-bold text-zinc-900">
                  {submittedRef}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyRef()}
                  aria-label="Copy reference number"
                  className="ml-1 inline-flex items-center justify-center w-7 h-7 rounded-lg hover:bg-zinc-200/70 text-zinc-600 transition-colors"
                >
                  {copiedRef ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              <div className="pt-1">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={resetForNextGuest}
                  style={{
                    background: `linear-gradient(135deg, ${secondaryColor} 0%, #0f172a 135%)`,
                  }}
                  className="inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 rounded-xl text-white text-xs sm:text-sm font-semibold shadow-lg shadow-slate-900/20"
                >
                  <Plus className="w-4 h-4" />
                  <span>Register Another Guest</span>
                </motion.button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="form-state"
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.25 }}
            >
              <ClientInformationSheet
                sheet={{
                  event_name: form.event_name,
                  event_date_display: form.event_date_display,
                  venue: form.venue,
                  sheet_title: form.sheet_title,
                  company_subtitle: form.company_subtitle,
                  show_logo: form.show_logo,
                  title_color: form.title_color,
                  date_color: form.date_color,
                  fields,
                }}
                mode="fill"
                values={values}
                onChangeValue={(key, val) => setValues((prev) => ({ ...prev, [key]: val }))}
                onSubmit={handleSubmit}
                submitting={submitting}
                submitLabel="Submit Information Sheet"
                onClear={resetForNextGuest}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quiet Footer */}
        <footer className="text-center text-[11px] text-slate-400/80 pt-1">
          {form.company_subtitle || 'KS Cross Asia Technologies Inc.'} · Interactive Registration Sheet
        </footer>
      </div>
    </div>
  );
}
