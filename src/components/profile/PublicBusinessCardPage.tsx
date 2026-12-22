import { useEffect, useState, type FormEvent } from 'react';
import { Check } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { downloadVCard } from '../../lib/businessCard';
import type { DigitalBusinessCard } from '../../types/erp';
import { Modal } from '../Modal';
import { BusinessCardPreview } from './BusinessCardPreview';
import { ShareCardQrModal } from './ShareCardQrModal';

interface PublicBusinessCardPageProps {
  slug: string;
}

export function PublicBusinessCardPage({ slug }: PublicBusinessCardPageProps) {
  const [card, setCard] = useState<DigitalBusinessCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const [exchangeOpen, setExchangeOpen] = useState(false);
  const [exchangeDone, setExchangeDone] = useState(false);
  const [exchangeBusy, setExchangeBusy] = useState(false);
  const [exchangeError, setExchangeError] = useState('');
  const [leadForm, setLeadForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    company: '',
    jobTitle: '',
    notes: '',
  });

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    apiRequest<{ card: DigitalBusinessCard }>(`/api/public/card/${encodeURIComponent(slug)}`, {
      skipAuthCheck: true,
    })
      .then((res) => {
        if (!active) return;
        setCard(res.card);
        document.title = `${res.card.displayName} — Digital Business Card`;
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Digital business card not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  function handleSaveContact() {
    if (!card) return;
    downloadVCard(card);
    apiRequest(`/api/public/card/${encodeURIComponent(card.slug)}/vcf-track`, {
      method: 'POST',
      skipAuthCheck: true,
    }).catch(() => {
      // non-fatal metric tracking
    });
  }

  async function handleSubmitExchange(e: FormEvent) {
    e.preventDefault();
    if (!card) return;
    setExchangeBusy(true);
    setExchangeError('');
    try {
      await apiRequest(`/api/public/card/${encodeURIComponent(card.slug)}/exchange`, {
        method: 'POST',
        body: leadForm,
        skipAuthCheck: true,
      });
      setExchangeDone(true);
      setLeadForm({ fullName: '', email: '', phone: '', company: '', jobTitle: '', notes: '' });
    } catch (err) {
      setExchangeError(err instanceof Error ? err.message : 'Unable to send your contact details.');
    } finally {
      setExchangeBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6 text-sm text-slate-400">
        Loading digital business card...
      </div>
    );
  }

  if (error || !card) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-sm w-full rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center space-y-3">
          <h1 className="font-display text-lg font-semibold text-white">Card Not Available</h1>
          <p className="text-xs text-slate-400">
            {error || 'This digital business card could not be found or has been unpublished.'}
          </p>
        </div>
      </div>
    );
  }

  const accent = card.accentColor || '#0369a1';

  return (
    <div
      className="min-h-screen px-4 py-8 sm:py-12 flex flex-col items-center justify-center gap-4"
      style={{
        background: `radial-gradient(circle at 20% 20%, ${accent}33 0%, transparent 50%), radial-gradient(circle at 80% 80%, ${card.secondaryColor || '#0f172a'}66 0%, transparent 55%), #020617`,
      }}
    >
      <BusinessCardPreview
        card={card}
        onSaveContact={handleSaveContact}
        onExchangeContact={() => {
          setExchangeDone(false);
          setExchangeError('');
          setExchangeOpen(true);
        }}
        onOpenQr={() => setShareOpen(true)}
        onShare={() => setShareOpen(true)}
        interactive
      />

      <ShareCardQrModal open={shareOpen} onClose={() => setShareOpen(false)} card={card} />

      {/* Contact Exchange Modal */}
      <Modal
        open={exchangeOpen}
        onClose={() => setExchangeOpen(false)}
        title={`Share your contact with ${card.displayName.split(' ')[0] || card.displayName}`}
        subtitle="Leave your details so they can follow up with you directly."
        maxWidthClass="max-w-md"
      >
        {exchangeDone ? (
          <div className="py-6 text-center space-y-3">
            <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <Check className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Contact details sent
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {card.displayName} can now view your info in their KSCAT-ERP Digital Card inbox.
            </p>
            <button
              type="button"
              onClick={() => setExchangeOpen(false)}
              className="px-4 py-2 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-medium"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmitExchange} className="space-y-3">
            {exchangeError && (
              <div className="p-2.5 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                {exchangeError}
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={leadForm.fullName}
                onChange={(e) => setLeadForm((p) => ({ ...p, fullName: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={leadForm.email}
                  onChange={(e) => setLeadForm((p) => ({ ...p, email: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Phone
                </label>
                <input
                  type="text"
                  value={leadForm.phone}
                  onChange={(e) => setLeadForm((p) => ({ ...p, phone: e.target.value }))}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Company
                </label>
                <input
                  type="text"
                  value={leadForm.company}
                  onChange={(e) => setLeadForm((p) => ({ ...p, company: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Job Title
                </label>
                <input
                  type="text"
                  value={leadForm.jobTitle}
                  onChange={(e) => setLeadForm((p) => ({ ...p, jobTitle: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Note (Optional)
              </label>
              <textarea
                rows={2}
                value={leadForm.notes}
                onChange={(e) => setLeadForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Great meeting you today!"
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setExchangeOpen(false)}
                className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={exchangeBusy}
                style={{ backgroundColor: accent }}
                className="px-4 py-2 rounded-lg text-white text-xs font-semibold disabled:opacity-60"
              >
                {exchangeBusy ? 'Sending...' : 'Send Contact'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
