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
import { formatWhatsappHref, normalizeExternalUrl } from '../../lib/businessCard';
import type { DigitalBusinessCard } from '../../types/erp';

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
  const accent = card.accentColor || '#c2410c';
  const initials = (card.displayName || 'K')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const quickActions = [
    card.phone
      ? { label: 'Call', href: `tel:${card.phone}`, Icon: Phone }
      : null,
    card.email
      ? { label: 'Email', href: `mailto:${card.email}`, Icon: Mail }
      : null,
    card.whatsapp
      ? { label: 'Message', href: formatWhatsappHref(card.whatsapp), Icon: MessageCircle }
      : null,
    card.bookingUrl
      ? { label: 'Book', href: normalizeExternalUrl(card.bookingUrl), Icon: Calendar }
      : null,
  ].filter(Boolean) as Array<{ label: string; href: string; Icon: typeof Phone }>;

  const isMinimal = card.template === 'minimal';
  const isEditorial = card.template === 'editorial';
  const isBanner = card.template === 'banner';

  return (
    <div className="w-full max-w-[372px] mx-auto rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-lg shadow-zinc-950/5">
      {/* Header / Cover Region */}
      {isMinimal ? (
        <div className="px-6 pt-7 pb-3 flex items-start justify-between gap-4">
          <div className="w-16 h-16 rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0">
            {card.avatarUrl ? (
              <img
                src={card.avatarUrl}
                alt={card.displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-display font-bold text-xl" style={{ color: accent }}>
                {initials}
              </span>
            )}
          </div>
          {card.companyLogoUrl && (
            <div className="bg-white rounded-lg px-2 py-1 border border-zinc-200/80 shrink-0">
              <img
                src={card.companyLogoUrl}
                alt={card.companyName || 'Company logo'}
                referrerPolicy="no-referrer"
                className="h-6 w-auto max-w-[96px] object-contain"
              />
            </div>
          )}
        </div>
      ) : (
        <div className="relative h-36 overflow-hidden" style={{ backgroundColor: accent }}>
          {card.coverUrl ? (
            <img
              src={card.coverUrl}
              alt="Card banner"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <div
              className="w-full h-full"
              style={{
                background: isBanner
                  ? `linear-gradient(135deg, ${accent} 0%, ${card.secondaryColor || '#18181b'} 100%)`
                  : `radial-gradient(circle at 82% 20%, rgba(255,255,255,0.28) 0%, transparent 48%), linear-gradient(135deg, ${accent} 0%, ${card.secondaryColor || '#18181b'} 140%)`,
              }}
            />
          )}

          {/* Subtle top-right action controls */}
          {interactive && (onOpenQr || onShare) && (
            <div className="absolute top-3 right-3 flex items-center gap-1.5">
              {onOpenQr && (
                <button
                  type="button"
                  onClick={onOpenQr}
                  aria-label="Show QR code"
                  className="p-2 rounded-full bg-black/35 hover:bg-black/55 text-white backdrop-blur-xs transition-colors"
                >
                  <QrCode className="w-3.5 h-3.5" />
                </button>
              )}
              {onShare && (
                <button
                  type="button"
                  onClick={onShare}
                  aria-label="Share card link"
                  className="p-2 rounded-full bg-black/35 hover:bg-black/55 text-white backdrop-blur-xs transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {/* HiHello Signature Wave Divider */}
          {card.template === 'wave' && (
            <svg
              viewBox="0 0 400 48"
              preserveAspectRatio="none"
              className="absolute bottom-0 left-0 w-full h-9 text-white dark:text-zinc-900"
              aria-hidden="true"
            >
              <path
                fill="currentColor"
                d="M0,22 C90,48 180,2 280,24 C330,35 370,28 400,16 L400,48 L0,48 Z"
              />
            </svg>
          )}

          {/* Slanted Editorial Cut */}
          {isEditorial && (
            <svg
              viewBox="0 0 400 40"
              preserveAspectRatio="none"
              className="absolute bottom-0 left-0 w-full h-7 text-white dark:text-zinc-900"
              aria-hidden="true"
            >
              <polygon fill="currentColor" points="0,34 400,4 400,40 0,40" />
            </svg>
          )}
        </div>
      )}

      {/* Avatar + Company Logo Badge (non-minimal layouts) */}
      {!isMinimal && (
        <div className="px-6 -mt-12 relative z-10 flex items-end justify-between gap-3">
          <div className="w-22 h-22 rounded-full ring-4 ring-white dark:ring-zinc-900 overflow-hidden bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0 shadow-sm">
            {card.avatarUrl ? (
              <img
                src={card.avatarUrl}
                alt={card.displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-display font-bold text-2xl" style={{ color: accent }}>
                {initials}
              </span>
            )}
          </div>
          {card.companyLogoUrl && (
            <div className="mb-1 bg-white rounded-lg px-2.5 py-1.5 border border-zinc-200/80 shadow-xs shrink-0">
              <img
                src={card.companyLogoUrl}
                alt={card.companyName || 'Company logo'}
                referrerPolicy="no-referrer"
                className="h-6 w-auto max-w-[96px] object-contain"
              />
            </div>
          )}
        </div>
      )}

      {/* Identity Block */}
      <div className="px-6 pt-4 pb-5 space-y-4">
        <div>
          <div className="flex flex-wrap items-baseline gap-2">
            <h2 className="font-display text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              {card.displayName || 'Your Name'}
            </h2>
            {card.pronouns && (
              <span className="text-xs text-zinc-400 dark:text-zinc-500">
                {card.pronouns}
              </span>
            )}
          </div>
          {(card.jobTitle || card.department) && (
            <p className="mt-0.5 text-sm font-medium text-zinc-700 dark:text-zinc-300">
              {[card.jobTitle, card.department].filter(Boolean).join(' · ')}
            </p>
          )}
          {card.companyName && (
            <p className="mt-0.5 text-xs font-semibold" style={{ color: accent }}>
              {card.companyName}
            </p>
          )}
          {card.headline && (
            <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {card.headline}
            </p>
          )}
          {card.bio && (
            <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed whitespace-pre-line">
              {card.bio}
            </p>
          )}
        </div>

        {/* Primary CTA Buttons (Save Contact & Exchange) */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onSaveContact}
            style={{ backgroundColor: accent }}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-white text-xs font-semibold hover:opacity-95 transition-opacity whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Save Contact</span>
          </button>
          <button
            type="button"
            onClick={onExchangeContact}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/70 text-zinc-900 dark:text-zinc-100 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5 shrink-0" />
            <span>Exchange</span>
          </button>
        </div>

        {/* Quick Icon Action Row */}
        {quickActions.length > 0 && (
          <div className="grid grid-cols-4 gap-2 pt-1">
            {quickActions.map(({ label, href, Icon }) => (
              <a
                key={label}
                href={interactive ? href : undefined}
                target={label === 'Book' || label === 'Message' ? '_blank' : undefined}
                rel={label === 'Book' || label === 'Message' ? 'noopener noreferrer' : undefined}
                onClick={(e) => {
                  if (!interactive) e.preventDefault();
                }}
                className="flex flex-col items-center gap-1 py-2.5 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/40 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 transition-colors"
              >
                <Icon className="w-4 h-4" style={{ color: accent }} />
                <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                  {label}
                </span>
              </a>
            ))}
          </div>
        )}

        {/* Direct Contact Details List */}
        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80 border-t border-zinc-100 dark:border-zinc-800/80">
          {card.phone && (
            <a
              href={interactive ? `tel:${card.phone}` : undefined}
              onClick={(e) => !interactive && e.preventDefault()}
              className="py-2.5 flex items-center gap-3 text-xs text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              <Phone className="w-4 h-4 shrink-0" style={{ color: accent }} />
              <div className="min-w-0">
                <div className="font-mono tabular-nums truncate">{card.phone}</div>
                <div className="text-[10px] text-zinc-400">Mobile</div>
              </div>
            </a>
          )}
          {card.email && (
            <a
              href={interactive ? `mailto:${card.email}` : undefined}
              onClick={(e) => !interactive && e.preventDefault()}
              className="py-2.5 flex items-center gap-3 text-xs text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              <Mail className="w-4 h-4 shrink-0" style={{ color: accent }} />
              <div className="min-w-0">
                <div className="truncate">{card.email}</div>
                <div className="text-[10px] text-zinc-400">Work Email</div>
              </div>
            </a>
          )}
          {card.website && (
            <a
              href={interactive ? normalizeExternalUrl(card.website) : undefined}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => !interactive && e.preventDefault()}
              className="py-2.5 flex items-center gap-3 text-xs text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              <Globe className="w-4 h-4 shrink-0" style={{ color: accent }} />
              <div className="min-w-0 flex-1">
                <div className="truncate">{card.website.replace(/^https?:\/\//i, '')}</div>
                <div className="text-[10px] text-zinc-400">Website</div>
              </div>
              <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            </a>
          )}
          {(card.location || card.address) && (
            <div className="py-2.5 flex items-start gap-3 text-xs text-zinc-700 dark:text-zinc-300">
              <MapPin className="w-4 h-4 shrink-0 mt-0.5" style={{ color: accent }} />
              <div className="min-w-0">
                {card.location && <div className="font-medium">{card.location}</div>}
                {card.address && (
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {card.address}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Social & Custom Links */}
        {card.links.length > 0 && (
          <div className="space-y-2 pt-1">
            {card.links.map((link) => (
              <a
                key={link.id}
                href={interactive ? normalizeExternalUrl(link.url) : undefined}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => !interactive && e.preventDefault()}
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-950/40 text-xs font-medium text-zinc-800 dark:text-zinc-200 transition-colors"
              >
                <span className="truncate">{link.label || link.platform}</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Subtle Footer Attribution */}
      <div className="px-6 py-3 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/40 text-center text-[11px] text-zinc-400 dark:text-zinc-500">
        {card.companyName || 'KSCAT-ERP'} · Digital Business Card
      </div>
    </div>
  );
}
