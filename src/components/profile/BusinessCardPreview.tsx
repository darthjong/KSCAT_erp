import {
  ArrowUpRight,
  Calendar,
  Download,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  QrCode,
  Share2,
  UserPlus,
} from 'lucide-react';
import {
  CARD_THEME_PRESETS,
  formatViberHref,
  formatWhatsappHref,
  normalizeExternalUrl,
} from '../../lib/businessCard';
import type { DigitalBusinessCard } from '../../types/erp';
import { BannerAnimationOverlay } from './BannerAnimationOverlay';

interface BusinessCardPreviewProps {
  card: DigitalBusinessCard;
  onSaveContact?: () => void;
  onExchangeContact?: () => void;
  onOpenQr?: () => void;
  onShare?: () => void;
  interactive?: boolean;
}

export function BusinessCardPreview({
  card,
  onSaveContact,
  onExchangeContact,
  onOpenQr,
  onShare,
  interactive = true,
}: BusinessCardPreviewProps) {
  const accent = card.accentColor || '#0f172a';
  const themePreset = CARD_THEME_PRESETS.find((t) => t.id === card.themePreset);
  const bannerGradient =
    themePreset?.gradient ||
    `linear-gradient(135deg, ${accent} 0%, ${card.secondaryColor || '#0f172a'} 100%)`;

  const posX = Number.isFinite(card.bannerPosX) ? card.bannerPosX : 50;
  const posY = Number.isFinite(card.bannerPosY) ? card.bannerPosY : 25;
  const isPan = card.bannerAnimation === 'cinematic_pan';

  const initials = (card.displayName || 'K')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const quickActions = [
    card.phone ? { label: 'Call', href: `tel:${card.phone}`, Icon: Phone, ext: false } : null,
    card.email ? { label: 'Email', href: `mailto:${card.email}`, Icon: Mail, ext: false } : null,
    card.website
      ? { label: 'Website', href: normalizeExternalUrl(card.website), Icon: Globe, ext: true }
      : card.bookingUrl
        ? { label: 'Book', href: normalizeExternalUrl(card.bookingUrl), Icon: Calendar, ext: true }
        : card.whatsapp
          ? { label: 'WhatsApp', href: formatWhatsappHref(card.whatsapp), Icon: MessageCircle, ext: true }
          : null,
  ].filter(Boolean) as Array<{ label: string; href: string; Icon: typeof Phone; ext: boolean }>;

  const contactRows = [
    card.phone
      ? {
          key: 'phone',
          label: 'Mobile',
          value: card.phone,
          href: `tel:${card.phone}`,
          Icon: Phone,
          mono: true,
          ext: false,
        }
      : null,
    card.viber
      ? {
          key: 'viber',
          label: 'Viber',
          value: card.viber,
          href: formatViberHref(card.viber),
          Icon: MessageCircle,
          mono: true,
          ext: false,
        }
      : null,
    card.whatsapp
      ? {
          key: 'whatsapp',
          label: 'WhatsApp',
          value: card.whatsapp,
          href: formatWhatsappHref(card.whatsapp),
          Icon: MessageCircle,
          mono: true,
          ext: true,
        }
      : null,
    card.email
      ? {
          key: 'email',
          label: 'Email',
          value: card.email,
          href: `mailto:${card.email}`,
          Icon: Mail,
          mono: false,
          ext: false,
        }
      : null,
    card.website
      ? {
          key: 'website',
          label: 'Website',
          value: card.website.replace(/^https?:\/\//i, ''),
          href: normalizeExternalUrl(card.website),
          Icon: Globe,
          mono: false,
          ext: true,
        }
      : null,
    card.bookingUrl
      ? {
          key: 'booking',
          label: 'Schedule',
          value: 'Book a meeting',
          href: normalizeExternalUrl(card.bookingUrl),
          Icon: Calendar,
          mono: false,
          ext: true,
        }
      : null,
  ].filter(Boolean) as Array<{
    key: string;
    label: string;
    value: string;
    href: string;
    Icon: typeof Phone;
    mono: boolean;
    ext: boolean;
  }>;

  const isMinimal = card.template === 'minimal';
  const isEditorial = card.template === 'editorial';
  const isWave = card.template === 'wave';

  return (
    <article className="w-full max-w-[388px] mx-auto rounded-2xl bg-white dark:bg-zinc-950 border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-2xl shadow-zinc-950/15">
      {/* Header Region — Company Logo anchored in Upper Right Corner with Transparent Background */}
      {isMinimal ? (
        <header className="relative px-6 pt-6 pb-4 border-b border-zinc-100 dark:border-zinc-800/80">
          <div className="flex items-start justify-between gap-4">
            <div className="w-16 h-16 rounded-2xl overflow-hidden bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center shrink-0">
              {card.avatarUrl ? (
                <img
                  src={card.avatarUrl}
                  alt={card.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-display font-bold text-xl tracking-tight" style={{ color: accent }}>
                  {initials}
                </span>
              )}
            </div>

            {card.companyLogoUrl && (
              <img
                src={card.companyLogoUrl}
                alt={card.companyName || 'Company logo'}
                referrerPolicy="no-referrer"
                className="h-9 w-auto max-w-[132px] object-contain object-right bg-transparent shrink-0"
              />
            )}
          </div>
          <div className="mt-4 h-0.5 w-12 rounded-full" style={{ backgroundColor: accent }} />
        </header>
      ) : (
        <header className="relative h-44 overflow-hidden" style={{ background: bannerGradient }}>
          {card.coverUrl ? (
            <img
              src={card.coverUrl}
              alt="Card banner"
              referrerPolicy="no-referrer"
              style={{ objectPosition: `${posX}% ${posY}%` }}
              className={`w-full h-full object-cover ${isPan ? 'kscat-anim-pan' : ''}`}
            />
          ) : (
            <div
              className={`w-full h-full ${isPan ? 'kscat-anim-pan' : ''}`}
              style={{ background: bannerGradient }}
            />
          )}

          {/* Live Banner Animation Overlay */}
          <BannerAnimationOverlay effect={card.bannerAnimation} />

          {/* Measured Contrast Scrim for upper-right transparent logo & crisp lower edge */}
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/30 z-[5]"
            aria-hidden="true"
          />

          {/* Transparent Company Logo — Upper Right Corner */}
          {card.companyLogoUrl && (
            <img
              src={card.companyLogoUrl}
              alt={card.companyName || 'Company logo'}
              referrerPolicy="no-referrer"
              className="absolute top-4 right-5 z-20 h-9 w-auto max-w-[136px] object-contain object-right bg-transparent drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)] pointer-events-none select-none"
            />
          )}

          {/* Refined Bottom Geometry per Template */}
          {isWave && (
            <svg
              viewBox="0 0 400 32"
              preserveAspectRatio="none"
              className="absolute bottom-0 left-0 w-full h-6 text-white dark:text-zinc-950 z-10"
              aria-hidden="true"
            >
              <path fill="currentColor" d="M0,26 Q200,0 400,26 L400,32 L0,32 Z" />
            </svg>
          )}
          {isEditorial && (
            <svg
              viewBox="0 0 400 28"
              preserveAspectRatio="none"
              className="absolute bottom-0 left-0 w-full h-6 text-white dark:text-zinc-950 z-10"
              aria-hidden="true"
            >
              <polygon fill="currentColor" points="0,28 400,2 400,28" />
            </svg>
          )}
        </header>
      )}

      {/* Portrait & Compact Action Controls Row */}
      {!isMinimal && (
        <div className="px-6 -mt-10 relative z-20 flex items-end justify-between gap-3">
          <div className="w-[76px] h-[76px] rounded-2xl ring-4 ring-white dark:ring-zinc-950 overflow-hidden bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center shrink-0 shadow-md">
            {card.avatarUrl ? (
              <img
                src={card.avatarUrl}
                alt={card.displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-display font-bold text-2xl tracking-tight" style={{ color: accent }}>
                {initials}
              </span>
            )}
          </div>

          {interactive && (onOpenQr || onShare) && (
            <div className="flex items-center gap-1.5 mb-1">
              {onOpenQr && (
                <button
                  type="button"
                  onClick={onOpenQr}
                  aria-label="Show QR code"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
                >
                  <QrCode className="w-4 h-4" />
                </button>
              )}
              {(onShare || onOpenQr) && (
                <button
                  type="button"
                  onClick={onShare || onOpenQr}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Body Content */}
      <div className="px-6 pt-4 pb-6 space-y-5">
        {/* Identity & Role */}
        <section className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-[22px] font-bold tracking-tight leading-tight text-zinc-900 dark:text-zinc-50">
              {card.displayName || 'Your Name'}
              {card.pronouns && (
                <span className="ml-2 text-xs font-normal text-zinc-400 dark:text-zinc-500">
                  {card.pronouns}
                </span>
              )}
            </h2>
            {isMinimal && interactive && onOpenQr && (
              <button
                type="button"
                onClick={onOpenQr}
                aria-label="Show QR code"
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900 shrink-0"
              >
                <QrCode className="w-4 h-4" />
              </button>
            )}
          </div>

          {card.jobTitle && (
            <p className="text-sm font-semibold tracking-tight" style={{ color: accent }}>
              {card.jobTitle}
            </p>
          )}
          {(card.department || card.companyName) && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {[card.department, card.companyName].filter(Boolean).join(' · ')}
            </p>
          )}
          {(card.headline || card.bio) && (
            <div className="pt-2 space-y-1.5">
              {card.headline && (
                <p className="text-[13px] font-medium text-zinc-700 dark:text-zinc-300 leading-snug">
                  {card.headline}
                </p>
              )}
              {card.bio && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed whitespace-pre-line">
                  {card.bio}
                </p>
              )}
            </div>
          )}
        </section>

        {/* Primary Action CTAs */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onSaveContact}
            style={{ backgroundColor: accent }}
            className="flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2.5 rounded-xl text-white text-xs font-semibold tracking-tight hover:opacity-92 transition-opacity whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Save Contact</span>
          </button>
          <button
            type="button"
            onClick={onExchangeContact}
            className="flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 text-xs font-semibold tracking-tight hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5 shrink-0" />
            <span>Exchange</span>
          </button>
        </div>

        {/* Sleek Segmented Quick Action Strip */}
        {quickActions.length > 0 && (
          <div className="flex items-center rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 divide-x divide-zinc-200 dark:divide-zinc-800 overflow-hidden">
            {quickActions.map(({ label, href, Icon, ext }) => (
              <a
                key={label}
                href={interactive ? href : undefined}
                target={ext ? '_blank' : undefined}
                rel={ext ? 'noopener noreferrer' : undefined}
                onClick={(e) => {
                  if (!interactive) e.preventDefault();
                }}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-zinc-800/80 transition-colors whitespace-nowrap"
              >
                <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: accent }} />
                <span>{label}</span>
              </a>
            ))}
          </div>
        )}

        {/* Executive Contact Ledger (Hairline Divided, Unboxed) */}
        {(contactRows.length > 0 || card.location || card.address) && (
          <section className="border-t border-zinc-100 dark:border-zinc-800/80 divide-y divide-zinc-100 dark:divide-zinc-800/80">
            {contactRows.map(({ key, label, value, href, Icon, mono, ext }) => (
              <a
                key={key}
                href={interactive ? href : undefined}
                target={ext ? '_blank' : undefined}
                rel={ext ? 'noopener noreferrer' : undefined}
                onClick={(e) => {
                  if (!interactive) e.preventDefault();
                }}
                className="group py-2.5 flex items-center gap-3 text-xs text-zinc-900 dark:text-zinc-100 hover:text-zinc-700 dark:hover:text-white transition-colors"
              >
                <Icon className="w-4 h-4 shrink-0 text-zinc-400 group-hover:text-zinc-700 dark:group-hover:text-zinc-200 transition-colors" />
                <div className="min-w-0 flex-1 flex items-baseline justify-between gap-3">
                  <span className="text-[11px] text-zinc-400 dark:text-zinc-500 shrink-0">
                    {label}
                  </span>
                  <span
                    className={`truncate text-right font-medium ${mono ? 'font-mono tabular-nums text-[11.5px]' : ''}`}
                  >
                    {value}
                  </span>
                </div>
                {ext && (
                  <ArrowUpRight className="w-3.5 h-3.5 text-zinc-300 dark:text-zinc-600 group-hover:text-zinc-500 shrink-0" />
                )}
              </a>
            ))}

            {(card.location || card.address) && (
              <div className="py-2.5 flex items-start gap-3 text-xs text-zinc-900 dark:text-zinc-100">
                <MapPin className="w-4 h-4 shrink-0 text-zinc-400 mt-0.5" />
                <div className="min-w-0 flex-1 flex items-baseline justify-between gap-3">
                  <span className="text-[11px] text-zinc-400 dark:text-zinc-500 shrink-0">
                    Office
                  </span>
                  <span className="text-right text-[11.5px] leading-snug text-zinc-700 dark:text-zinc-300">
                    {card.address || card.location}
                  </span>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Social & Custom Links */}
        {card.links.length > 0 && (
          <section className="space-y-1.5 pt-1">
            {card.links.map((link) => (
              <a
                key={link.id}
                href={interactive ? normalizeExternalUrl(link.url) : undefined}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  if (!interactive) e.preventDefault();
                }}
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 bg-transparent hover:bg-zinc-50/70 dark:hover:bg-zinc-900/50 text-xs font-medium text-zinc-800 dark:text-zinc-200 transition-colors"
              >
                <span className="truncate">{link.label || link.platform}</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              </a>
            ))}
          </section>
        )}
      </div>

      {/* Minimal Executive Footer */}
      <footer className="px-6 py-3 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between text-[11px] text-zinc-400 dark:text-zinc-500">
        <span className="truncate">{card.companyName || 'KSCAT-ERP'}</span>
        <span className="shrink-0">Digital Card</span>
      </footer>
    </article>
  );
}
