import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  QrCode,
  SlidersHorizontal,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import {
  CARD_THEME_PRESETS,
  buildCardShareUrl,
  downloadVCard,
} from '../../lib/businessCard';
import { copyToClipboard } from '../../lib/cloudflareSql';
import type { DigitalBusinessCard, DigitalCardLead } from '../../types/erp';
import { ShareCardQrModal } from './ShareCardQrModal';

interface DashboardBusinessCardWidgetProps {
  onCustomize?: () => void;
  onNotify?: (msg: string, type?: 'success' | 'error') => void;
}

export function DashboardBusinessCardWidget({
  onCustomize,
  onNotify,
}: DashboardBusinessCardWidgetProps) {
  const [card, setCard] = useState<DigitalBusinessCard | null>(null);
  const [leadsCount, setLeadsCount] = useState(0);
  const [isNew, setIsNew] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest<{ card: DigitalBusinessCard; leads: DigitalCardLead[]; isNew: boolean }>(
      '/api/profile/business-card'
    )
      .then((res) => {
        if (!active) return;
        setCard({
          ...res.card,
          viber: res.card.viber ?? '',
          bannerPosX: res.card.bannerPosX ?? 50,
          bannerPosY: res.card.bannerPosY ?? 25,
          bannerAnimation: res.card.bannerAnimation || 'aurora_ribbon',
          themePreset: res.card.themePreset || 'corporate_blue',
          shortCode: res.card.shortCode || '',
        });
        setLeadsCount(Array.isArray(res.leads) ? res.leads.length : 0);
        setIsNew(Boolean(res.isNew));
      })
      .catch(() => {
        // Silently omit widget if business card endpoint is unavailable
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const theme = useMemo(() => {
    if (!card) return CARD_THEME_PRESETS[0];
    return CARD_THEME_PRESETS.find((t) => t.id === card.themePreset) ?? CARD_THEME_PRESETS[0];
  }, [card]);

  if (!loaded || !card) return null;

  const accent = card.accentColor || theme.accent || '#0369a1';
  const shareUrl = buildCardShareUrl(card.slug);
  const initials = card.displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  async function handleCopyLink() {
    const ok = await copyToClipboard(shareUrl);
    if (ok) {
      setCopied(true);
      onNotify?.('Digital business card link copied.');
      window.setTimeout(() => setCopied(false), 1800);
    } else {
      onNotify?.('Unable to copy link to clipboard.', 'error');
    }
  }

  function handleDownloadVcf() {
    if (!card) return;
    downloadVCard(card);
    onNotify?.('Downloaded contact vCard (.vcf).');
  }

  return (
    <>
      <section className="rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-white/88 dark:bg-zinc-900/80 backdrop-blur-md overflow-hidden">
        <div className="h-1.5 w-full" style={{ background: theme.gradient || accent }} />
        <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          {/* Identity */}
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-full shrink-0 border border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 overflow-hidden flex items-center justify-center">
              {card.avatarUrl ? (
                <img
                  src={card.avatarUrl}
                  alt={card.displayName}
                  className="w-full h-full object-cover"
                />
              ) : card.companyLogoUrl ? (
                <img
                  src={card.companyLogoUrl}
                  alt={card.companyName || 'Company logo'}
                  className="w-full h-full object-contain p-1.5 bg-white"
                />
              ) : (
                <span className="text-sm font-semibold" style={{ color: accent }}>
                  {initials || 'ME'}
                </span>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                  My Digital Business Card
                </span>
                <span className="text-zinc-300 dark:text-zinc-700">·</span>
                <span
                  className={`text-[11px] font-medium ${
                    card.isPublished && !isNew
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {isNew ? 'Ready to publish' : card.isPublished ? 'Live & shareable' : 'Draft'}
                </span>
              </div>
              <div className="mt-0.5 flex items-baseline gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  {card.displayName}
                </h3>
                {(card.jobTitle || card.companyName) && (
                  <span className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    {[card.jobTitle, card.companyName].filter(Boolean).join(' · ')}
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums font-mono">
                <span>{card.viewCount ?? 0} views</span>
                <span className="text-zinc-300 dark:text-zinc-700">·</span>
                <span>{card.vcfDownloads ?? 0} saves</span>
                <span className="text-zinc-300 dark:text-zinc-700">·</span>
                <span>{leadsCount} leads</span>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              style={{ backgroundColor: accent }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-white text-xs font-semibold hover:opacity-95 transition-opacity whitespace-nowrap"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>Scan Contact QR</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Link'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadVcf}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.vcf</span>
            </button>
            <a
              href={shareUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Live Card</span>
            </a>
            {onCustomize && (
              <button
                type="button"
                onClick={onCustomize}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-700 whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Customize Card</span>
              </button>
            )}
          </div>
        </div>
      </section>

      <ShareCardQrModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        card={card}
        onNotify={onNotify}
      />
    </>
  );
}
