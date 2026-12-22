import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  ImagePlus,
  Link2,
  Mail,
  Palette,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import {
  BANNER_EFFECTS,
  CARD_PLATFORM_OPTIONS,
  CARD_THEME_PRESETS,
  DEFAULT_SKY_BANNER_URL,
  buildCardShareUrl,
  compressImageFile,
  downloadVCard,
  generateEmailSignatureHtml,
  type BannerEffectCategory,
  type CardThemeCategory,
} from '../../lib/businessCard';
import { copyToClipboard, downloadTextFile } from '../../lib/cloudflareSql';
import { formatDateTime } from '../../lib/format';
import { exportTableToPdf } from '../../lib/pdfExport';
import type {
  DigitalBusinessCard,
  DigitalCardLead,
  DigitalCardLink,
  DigitalCardTemplate,
  UserProfile,
} from '../../types/erp';
import { ErpKpiStrip } from '../ErpKpiStrip';
import { ExportMenu } from '../ExportMenu';
import { BusinessCardPreview } from './BusinessCardPreview';
import { ShareCardQrModal } from './ShareCardQrModal';

type EditorSection = 'banner' | 'details' | 'links' | 'leads';

interface DigitalBusinessCardTabProps {
  currentUser: UserProfile;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

const TEMPLATES: Array<{ id: DigitalCardTemplate; label: string }> = [
  { id: 'wave', label: 'Classic Wave' },
  { id: 'editorial', label: 'Editorial Cut' },
  { id: 'banner', label: 'Bold Banner' },
  { id: 'minimal', label: 'Minimal' },
];

export function DigitalBusinessCardTab({ currentUser, onNotify }: DigitalBusinessCardTabProps) {
  const [section, setSection] = useState<EditorSection>('banner');
  const [effectCat, setEffectCat] = useState<BannerEffectCategory>('all');
  const [themeCat, setThemeCat] = useState<CardThemeCategory>('all');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [saving, setSaving] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [leads, setLeads] = useState<DigitalCardLead[]>([]);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedShort, setCopiedShort] = useState(false);
  const [copiedSig, setCopiedSig] = useState(false);
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;

  const [card, setCard] = useState<DigitalBusinessCard>({
    slug: currentUser.username || 'my-card',
    isPublished: true,
    template: 'wave',
    accentColor: '#0369a1',
    secondaryColor: '#0f172a',
    displayName: currentUser.fullName,
    pronouns: '',
    jobTitle: currentUser.jobTitle || '',
    department: currentUser.department || '',
    companyName: 'KS Cross Asia Technologies Inc.',
    headline: '',
    bio: '',
    avatarUrl: '',
    coverUrl: '',
    companyLogoUrl: '/assets/aistudio/kscat_logo_5a3936b7.png',
    email: currentUser.email,
    phone: currentUser.phone || '',
    viber: currentUser.phone || '',
    whatsapp: currentUser.phone || '',
    website: '',
    location: 'Metro Manila, Philippines',
    address: '',
    bookingUrl: '',
    bannerPosX: 50,
    bannerPosY: 25,
    bannerAnimation: 'aurora_ribbon',
    themePreset: 'corporate_blue',
    shortCode: '',
    links: [],
    viewCount: 0,
    vcfDownloads: 0,
  });

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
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
        setLeads(res.leads || []);
        setIsNew(Boolean(res.isNew));
      })
      .catch((err) => {
        if (!active) return;
        const msg = err instanceof Error ? err.message : 'Unable to load your digital business card.';
        setLoadError(msg);
        onNotifyRef.current(msg, 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  const shareUrl = useMemo(() => buildCardShareUrl(card.slug || 'my-card'), [card.slug]);
  const shortUrl = useMemo(
    () => buildCardShareUrl(card.slug || 'my-card', true, card.shortCode),
    [card.slug, card.shortCode]
  );
  const signatureHtml = useMemo(() => generateEmailSignatureHtml(card), [card]);

  const visibleEffects = useMemo(
    () =>
      effectCat === 'all'
        ? BANNER_EFFECTS
        : BANNER_EFFECTS.filter((ef) => ef.category === effectCat),
    [effectCat]
  );

  const visibleThemes = useMemo(
    () =>
      themeCat === 'all'
        ? CARD_THEME_PRESETS
        : CARD_THEME_PRESETS.filter((th) => th.category === themeCat),
    [themeCat]
  );

  const activeEffectLabel =
    BANNER_EFFECTS.find((e) => e.id === card.bannerAnimation)?.label ?? 'None';
  const activeThemeLabel =
    CARD_THEME_PRESETS.find((t) => t.id === card.themePreset)?.label ?? 'Custom';

  async function handleSave(successMessage = 'Digital business card saved and published.') {
    setSaving(true);
    try {
      const res = await apiRequest<{ card: DigitalBusinessCard }>('/api/profile/business-card', {
        method: 'PUT',
        body: card,
      });
      setCard(res.card);
      setIsNew(false);
      onNotify(successMessage);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save digital business card.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleImageUpload(
    field: 'avatarUrl' | 'coverUrl' | 'companyLogoUrl',
    e: ChangeEvent<HTMLInputElement>,
    maxDim: number
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const compressed = await compressImageFile(file, maxDim, 0.84);
      setCard((prev) => ({ ...prev, [field]: compressed }));
      onNotify('Image uploaded. Click "Save Banner & Theme" to publish.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to process image.', 'error');
    }
  }

  function applyBannerPreset(pos: 'top' | 'center' | 'bottom' | 'left' | 'right') {
    const map = {
      top: { x: 50, y: 10 },
      center: { x: 50, y: 50 },
      bottom: { x: 50, y: 90 },
      left: { x: 15, y: 50 },
      right: { x: 85, y: 50 },
    }[pos];
    setCard((p) => ({ ...p, bannerPosX: map.x, bannerPosY: map.y }));
  }

  function addLink() {
    const next: DigitalCardLink = {
      id: `link-${Date.now()}`,
      platform: 'linkedin',
      label: 'LinkedIn',
      url: '',
    };
    setCard((prev) => ({ ...prev, links: [...prev.links, next] }));
  }

  function updateLink(id: string, patch: Partial<DigitalCardLink>) {
    setCard((prev) => ({
      ...prev,
      links: prev.links.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  }

  function removeLink(id: string) {
    setCard((prev) => ({
      ...prev,
      links: prev.links.filter((item) => item.id !== id),
    }));
  }

  async function handleDeleteLead(leadId: number) {
    try {
      await apiRequest(`/api/profile/business-card/leads/${leadId}`, { method: 'DELETE' });
      setLeads((prev) => prev.filter((l) => l.id !== leadId));
      onNotify('Contact removed from card inbox.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to delete contact.', 'error');
    }
  }

  function handleExportLeadsCsv() {
    const header = ['Name', 'Email', 'Phone', 'Company', 'Job Title', 'Notes', 'Received At'];
    const esc = (v: string) => `"${String(v || '').replace(/"/g, '""')}"`;
    const rows = leads.map((l) =>
      [l.fullName, l.email, l.phone, l.company, l.jobTitle, l.notes, l.createdAt].map(esc).join(',')
    );
    downloadTextFile(`${card.slug}-leads.csv`, [header.join(','), ...rows].join('\n'), 'text/csv;charset=utf-8');
    onNotify('Downloaded exchanged contacts CSV.');
  }

  function handleExportLeadsPdf() {
    const today = new Date().toISOString().slice(0, 10);
    const convRate = card.viewCount > 0 ? ((leads.length / card.viewCount) * 100).toFixed(1) : '0.0';
    exportTableToPdf({
      title: `Digital Card Exchanges — ${card.displayName}`,
      subtitle: 'Contacts collected from public card QR scans & exchanges',
      moduleLabel: 'Profile · Digital Business Card',
      filename: `${card.slug}-leads-${today}.pdf`,
      orientation: 'landscape',
      kpis: [
        { label: 'Card Views', value: String(card.viewCount) },
        { label: 'Contact Saves', value: String(card.vcfDownloads) },
        { label: 'Exchanges', value: String(leads.length), tone: 'accent' },
        { label: 'Exchange Rate', value: `${convRate}%` },
      ],
      columns: [
        { header: 'Name', key: 'fullName' },
        { header: 'Company', key: 'company' },
        { header: 'Title', key: 'jobTitle' },
        { header: 'Email', key: 'email' },
        { header: 'Phone', key: 'phone' },
        { header: 'Received', format: (l: DigitalCardLead) => formatDateTime(l.createdAt) },
      ],
      rows: leads,
    });
    onNotify('Downloaded exchanged contacts PDF.');
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-10 text-center text-sm text-zinc-500">
        Loading your digital business card studio...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {loadError && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Could not sync saved card from server ({loadError}). You can retry loading or edit and save your card below.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setReloadTick((n) => n + 1)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-zinc-900 text-xs font-semibold text-amber-900 dark:text-amber-100 hover:bg-amber-100/60 dark:hover:bg-amber-900/40 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
            Digital Business Card
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Share your interactive contact card via QR scan, custom link, Viber, or instant vCard download.
            <span className="ml-2 font-mono tabular-nums">
              {card.viewCount} views · {card.vcfDownloads} saves · {leads.length} leads
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
            style={{ backgroundColor: card.accentColor || '#0369a1' }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-white text-xs font-semibold hover:opacity-95 whitespace-nowrap"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Scan Contact QR</span>
          </button>
          <button
            type="button"
            onClick={() => setSection(section === 'details' ? 'banner' : 'details')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 whitespace-nowrap"
          >
            <User className="w-3.5 h-3.5" />
            <span>{section === 'details' ? 'Banner & Theme' : 'Edit Profile Details'}</span>
          </button>
        </div>
      </div>

      {/* Main Split: Dark Ambient Live Preview (Left) + Controls Stack (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sticky Dark Ambient Live Card Preview */}
        <div
          className="lg:col-span-5 lg:sticky lg:top-20 rounded-2xl p-5 sm:p-7 overflow-hidden"
          style={{
            background: `radial-gradient(circle at 18% 18%, ${card.accentColor || '#0369a1'}44 0%, transparent 52%), radial-gradient(circle at 82% 85%, ${card.secondaryColor || '#0f172a'}99 0%, transparent 60%), #07192d`,
          }}
        >
          <BusinessCardPreview
            card={card}
            onSaveContact={() => downloadVCard(card)}
            onExchangeContact={() => setSection('leads')}
            onOpenQr={() => setShareModalOpen(true)}
            onShare={() => setShareModalOpen(true)}
            interactive
          />
        </div>

        {/* Right Controls Column */}
        <div className="lg:col-span-7 space-y-5">
          {/* Card Editor Card */}
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
            {/* Section Header + Save */}
            <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-800/80 overflow-x-auto max-w-full">
                {[
                  { key: 'banner' as EditorSection, label: 'Banner & Theme', Icon: Palette },
                  { key: 'details' as EditorSection, label: 'Profile Details', Icon: User },
                  { key: 'links' as EditorSection, label: 'Links', Icon: Link2 },
                  { key: 'leads' as EditorSection, label: `Leads (${leads.length})`, Icon: Mail },
                ].map(({ key, label, Icon }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSection(key)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      section === key
                        ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                style={{ backgroundColor: card.accentColor || '#0369a1' }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-white text-xs font-semibold hover:opacity-95 disabled:opacity-60 whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save Settings'}</span>
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-6">
              {section === 'banner' && (
                <>
                  {/* Header Photo Banner */}
                  <div className="space-y-2.5">
                    <label className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                      Header Photo Banner
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      <div
                        className="w-24 h-16 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-700 shrink-0"
                        style={{
                          background:
                            CARD_THEME_PRESETS.find((t) => t.id === card.themePreset)?.gradient ||
                            card.accentColor,
                        }}
                      >
                        {card.coverUrl && (
                          <img
                            src={card.coverUrl}
                            alt="Banner preview"
                            style={{ objectPosition: `${card.bannerPosX}% ${card.bannerPosY}%` }}
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload Photo Banner</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            onChange={(e) => void handleImageUpload('coverUrl', e, 840)}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setCard((p) => ({ ...p, coverUrl: DEFAULT_SKY_BANNER_URL }))}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>Default Sky Photo</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCard((p) => ({ ...p, coverUrl: '' }))}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                        >
                          <Palette className="w-3.5 h-3.5" />
                          <span>Solid Theme Only</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Banner Image Position */}
                  <div className="space-y-3 pt-4 border-t border-zinc-100 dark:border-zinc-800">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                        Banner Image Position
                      </label>
                      <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                        {card.bannerPosX}% · {card.bannerPosY}%
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['top', 'center', 'bottom', 'left', 'right'] as const).map((pos) => (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => applyBannerPreset(pos)}
                          className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 capitalize"
                        >
                          {pos}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] text-zinc-500">
                          <span>Horizontal (Left → Right)</span>
                          <span className="font-mono tabular-nums">{card.bannerPosX}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={card.bannerPosX}
                          onChange={(e) => setCard((p) => ({ ...p, bannerPosX: Number(e.target.value) }))}
                          className="w-full accent-sky-700"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] text-zinc-500">
                          <span>Vertical (Top → Bottom)</span>
                          <span className="font-mono tabular-nums">{card.bannerPosY}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={card.bannerPosY}
                          onChange={(e) => setCard((p) => ({ ...p, bannerPosY: Number(e.target.value) }))}
                          className="w-full accent-sky-700"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Card Layout Quick Picker */}
                  <div className="space-y-2 pt-4 border-t border-zinc-100 dark:border-zinc-800">
                    <label className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                      Card Layout Style
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {TEMPLATES.map((tpl) => {
                        const active = card.template === tpl.id;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => setCard((p) => ({ ...p, template: tpl.id }))}
                            className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                              active
                                ? 'border-zinc-900 dark:border-white bg-zinc-900 dark:bg-white text-white dark:text-zinc-900'
                                : 'border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                            }`}
                          >
                            {tpl.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Banner Animation Effect */}
                  <div className="space-y-3 pt-4 border-t border-zinc-100 dark:border-zinc-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                        <Sparkles className="w-3.5 h-3.5" style={{ color: card.accentColor }} />
                        <span>Banner Animation Effect</span>
                      </div>
                      <span className="text-[11px] text-zinc-500">
                        Active: <strong className="text-zinc-800 dark:text-zinc-200">{activeEffectLabel}</strong>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        { key: 'all' as BannerEffectCategory, label: 'All Effects' },
                        { key: 'motion' as BannerEffectCategory, label: 'Motion & Reveal' },
                        { key: 'weather' as BannerEffectCategory, label: 'Weather & Nature' },
                        { key: 'fx' as BannerEffectCategory, label: 'Celebration & FX' },
                      ].map((t) => (
                        <button
                          key={t.key}
                          type="button"
                          onClick={() => setEffectCat(t.key)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                            effectCat === t.key
                              ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto pr-1">
                      {visibleEffects.map((ef) => {
                        const active = card.bannerAnimation === ef.id;
                        return (
                          <button
                            key={ef.id}
                            type="button"
                            onClick={() => setCard((p) => ({ ...p, bannerAnimation: ef.id }))}
                            style={active ? { borderColor: card.accentColor } : undefined}
                            className={`p-3 rounded-xl border text-left transition-colors ${
                              active
                                ? 'bg-zinc-50 dark:bg-zinc-800/70 ring-1 ring-inset ring-black/5'
                                : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                            }`}
                          >
                            <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                              {ef.label}
                            </div>
                            <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                              {ef.desc}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Accent & Fallback Color Theme */}
                  <div className="space-y-3 pt-4 border-t border-zinc-100 dark:border-zinc-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                        Accent &amp; Fallback Color Theme
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        Active: <strong className="text-zinc-800 dark:text-zinc-200">{activeThemeLabel}</strong>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        { key: 'all' as CardThemeCategory, label: 'All Themes' },
                        { key: 'corporate' as CardThemeCategory, label: 'Corporate' },
                        { key: 'personal' as CardThemeCategory, label: 'Personal Styles' },
                        { key: 'seasons' as CardThemeCategory, label: 'Seasons' },
                        { key: 'events' as CardThemeCategory, label: 'Events & Celebrations' },
                      ].map((t) => (
                        <button
                          key={t.key}
                          type="button"
                          onClick={() => setThemeCat(t.key)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                            themeCat === t.key
                              ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
                      {visibleThemes.map((th) => {
                        const active = card.themePreset === th.id;
                        return (
                          <button
                            key={th.id}
                            type="button"
                            onClick={() =>
                              setCard((p) => ({
                                ...p,
                                themePreset: th.id,
                                accentColor: th.accent,
                                secondaryColor: th.secondary,
                              }))
                            }
                            style={active ? { borderColor: th.accent } : undefined}
                            className={`p-2.5 rounded-xl border text-left transition-colors ${
                              active
                                ? 'bg-zinc-50 dark:bg-zinc-800/70'
                                : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                            }`}
                          >
                            <div
                              className="h-6 rounded-md w-full mb-2"
                              style={{ background: th.gradient }}
                            />
                            <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                              {th.label}
                            </div>
                            <div className="mt-0.5 text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                              {th.desc}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                          Button &amp; Text Accent
                        </span>
                        <label className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-mono cursor-pointer">
                          <input
                            type="color"
                            value={card.accentColor}
                            onChange={(e) => setCard((p) => ({ ...p, accentColor: e.target.value }))}
                            className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer"
                          />
                          <span>{card.accentColor.toUpperCase()}</span>
                        </label>
                      </div>

                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSave('Banner & theme saved to your account.')}
                        style={{ backgroundColor: card.accentColor || '#0369a1' }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-semibold hover:opacity-95 disabled:opacity-60"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Save Banner &amp; Theme</span>
                      </button>
                    </div>
                  </div>
                </>
              )}

              {section === 'details' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { key: 'avatarUrl' as const, label: 'Profile Photo / Avatar', maxDim: 420 },
                      { key: 'companyLogoUrl' as const, label: 'Company Logo (shown inside QR)', maxDim: 240 },
                    ].map((imgItem) => (
                      <div key={imgItem.key} className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 flex items-center justify-between gap-3">
                        <div className="text-xs font-medium text-zinc-800 dark:text-zinc-200 truncate">
                          {imgItem.label}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <label className="px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-[11px] font-medium cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800">
                            Upload
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={(e) => void handleImageUpload(imgItem.key, e, imgItem.maxDim)}
                            />
                          </label>
                          {card[imgItem.key] && (
                            <button
                              type="button"
                              onClick={() => setCard((p) => ({ ...p, [imgItem.key]: '' }))}
                              className="text-[11px] text-red-600 hover:underline"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        Full Display Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={card.displayName}
                        onChange={(e) => setCard((p) => ({ ...p, displayName: e.target.value }))}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        Pronouns
                      </label>
                      <input
                        type="text"
                        value={card.pronouns}
                        onChange={(e) => setCard((p) => ({ ...p, pronouns: e.target.value }))}
                        placeholder="he/him"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        Job Title
                      </label>
                      <input
                        type="text"
                        value={card.jobTitle}
                        onChange={(e) => setCard((p) => ({ ...p, jobTitle: e.target.value }))}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        Department
                      </label>
                      <input
                        type="text"
                        value={card.department}
                        onChange={(e) => setCard((p) => ({ ...p, department: e.target.value }))}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        Company Name
                      </label>
                      <input
                        type="text"
                        value={card.companyName}
                        onChange={(e) => setCard((p) => ({ ...p, companyName: e.target.value }))}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        Tagline / Headline
                      </label>
                      <input
                        type="text"
                        value={card.headline}
                        onChange={(e) => setCard((p) => ({ ...p, headline: e.target.value }))}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        Mobile Phone
                      </label>
                      <input
                        type="text"
                        value={card.phone}
                        onChange={(e) => setCard((p) => ({ ...p, phone: e.target.value }))}
                        placeholder="+63 916 635 4471"
                        className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        Viber Number
                      </label>
                      <input
                        type="text"
                        value={card.viber}
                        onChange={(e) => setCard((p) => ({ ...p, viber: e.target.value }))}
                        placeholder="+63 916 635 4471"
                        className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        WhatsApp Number
                      </label>
                      <input
                        type="text"
                        value={card.whatsapp}
                        onChange={(e) => setCard((p) => ({ ...p, whatsapp: e.target.value }))}
                        placeholder="+63 916 635 4471"
                        className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        Work Email
                      </label>
                      <input
                        type="email"
                        value={card.email}
                        onChange={(e) => setCard((p) => ({ ...p, email: e.target.value }))}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        Website
                      </label>
                      <input
                        type="text"
                        value={card.website}
                        onChange={(e) => setCard((p) => ({ ...p, website: e.target.value }))}
                        placeholder="https://yourcompany.com"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        Booking / Calendar URL
                      </label>
                      <input
                        type="text"
                        value={card.bookingUrl}
                        onChange={(e) => setCard((p) => ({ ...p, bookingUrl: e.target.value }))}
                        placeholder="https://cal.com/yourname"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      Office Address
                    </label>
                    <input
                      type="text"
                      value={card.address}
                      onChange={(e) => setCard((p) => ({ ...p, address: e.target.value }))}
                      placeholder="Km. 23 East Service Rd., Cupang, Muntinlupa City"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      Short Bio
                    </label>
                    <textarea
                      rows={2}
                      value={card.bio}
                      onChange={(e) => setCard((p) => ({ ...p, bio: e.target.value }))}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                  </div>
                </div>
              )}

              {section === 'links' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Add LinkedIn, social profiles, portfolios, or scheduling links (up to 12).
                    </p>
                    <button
                      type="button"
                      onClick={addLink}
                      disabled={card.links.length >= 12}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-medium disabled:opacity-50 whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Link</span>
                    </button>
                  </div>

                  {card.links.length === 0 ? (
                    <div className="py-8 text-center rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 text-xs text-zinc-500">
                      No social links added yet.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {card.links.map((link) => {
                        const opt =
                          CARD_PLATFORM_OPTIONS.find((o) => o.value === link.platform) ??
                          CARD_PLATFORM_OPTIONS[0];
                        return (
                          <div
                            key={link.id}
                            className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/40 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                          >
                            <select
                              value={link.platform}
                              onChange={(e) => {
                                const nextPlat = e.target.value as DigitalCardLink['platform'];
                                const meta = CARD_PLATFORM_OPTIONS.find((o) => o.value === nextPlat);
                                updateLink(link.id, {
                                  platform: nextPlat,
                                  label: link.label || meta?.label || 'Link',
                                });
                              }}
                              className="sm:col-span-3 px-2.5 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                            >
                              {CARD_PLATFORM_OPTIONS.map((o) => (
                                <option key={o.value} value={o.value}>
                                  {o.label}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={link.label}
                              onChange={(e) => updateLink(link.id, { label: e.target.value })}
                              placeholder="Label"
                              className="sm:col-span-3 px-2.5 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                            />
                            <input
                              type="url"
                              value={link.url}
                              onChange={(e) => updateLink(link.id, { url: e.target.value })}
                              placeholder={opt.placeholder}
                              className="sm:col-span-5 px-2.5 py-2 text-xs font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                            />
                            <button
                              type="button"
                              onClick={() => removeLink(link.id)}
                              aria-label="Remove link"
                              className="sm:col-span-1 p-2 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-center"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {section === 'leads' && (
                <div className="space-y-4">
                  <ErpKpiStrip
                    items={[
                      {
                        id: 'card-views',
                        label: 'Card Views',
                        value: String(card.viewCount || 0),
                        sublabel: 'QR scans & link opens',
                        icon: Eye,
                        tone: 'sky',
                      },
                      {
                        id: 'card-saves',
                        label: 'Contact Saves',
                        value: String(card.vcfDownloads || 0),
                        sublabel: 'vCard (.vcf) downloads',
                        icon: Download,
                        tone: 'emerald',
                      },
                      {
                        id: 'card-leads',
                        label: 'Exchanged Contacts',
                        value: String(leads.length),
                        sublabel: 'Saved directly to inbox',
                        icon: User,
                        tone: 'accent',
                      },
                      {
                        id: 'card-rate',
                        label: 'Exchange Rate',
                        value: `${
                          card.viewCount > 0 ? ((leads.length / card.viewCount) * 100).toFixed(1) : '0.0'
                        }%`,
                        sublabel: 'Leads per card view',
                        icon: Sparkles,
                        tone: 'slate',
                        progressPct:
                          card.viewCount > 0
                            ? Math.min(100, (leads.length / card.viewCount) * 100)
                            : 0,
                      },
                    ]}
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        Exchanged Contacts ({leads.length})
                      </h4>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Contacts captured when recipients tap Exchange on your public card.
                      </p>
                    </div>
                    {leads.length > 0 && (
                      <ExportMenu
                        onExportCsv={handleExportLeadsCsv}
                        onExportPdf={handleExportLeadsPdf}
                      />
                    )}
                  </div>

                  {leads.length === 0 ? (
                    <div className="py-8 text-center rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 text-xs text-zinc-500">
                      No exchanged contacts yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-zinc-100 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
                      {leads.map((lead) => (
                        <div key={lead.id} className="p-3.5 flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-0.5">
                            <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                              {lead.fullName}
                              {(lead.jobTitle || lead.company) && (
                                <span className="font-normal text-zinc-500">
                                  {' · '}
                                  {[lead.jobTitle, lead.company].filter(Boolean).join(' at ')}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono text-zinc-500 flex flex-wrap gap-2">
                              {lead.email && <span>{lead.email}</span>}
                              {lead.phone && <span>{lead.phone}</span>}
                              <span>{formatDateTime(lead.createdAt)}</span>
                            </div>
                            {lead.notes && (
                              <p className="text-xs text-zinc-600 dark:text-zinc-400">{lead.notes}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDeleteLead(lead.id)}
                            aria-label={`Remove ${lead.fullName}`}
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Copyable Email Signature */}
                  <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      HTML Email Signature
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await copyToClipboard(signatureHtml);
                        if (ok) {
                          setCopiedSig(true);
                          onNotify('HTML email signature copied.');
                          setTimeout(() => setCopiedSig(false), 1800);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium"
                    >
                      {copiedSig ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedSig ? 'Copied HTML' : 'Copy Signature HTML'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Share & Distribute Panel (matches Screenshot 3!) */}
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Share &amp; Distribute
              </h3>
              <button
                type="button"
                onClick={() => setCard((p) => ({ ...p, isPublished: !p.isPublished }))}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                  card.isPublished
                    ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                    : 'border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                <Eye className="w-3 h-3" />
                <span>{card.isPublished ? 'Published Publicly' : 'Unpublished Draft'}</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Custom Card Link Slug
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={card.slug}
                  onChange={(e) =>
                    setCard((p) => ({
                      ...p,
                      slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
                    }))
                  }
                  placeholder="your-name"
                  className="flex-1 min-w-0 px-3 py-2 text-xs font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave('Custom card slug updated.')}
                  style={{ backgroundColor: card.accentColor || '#0369a1' }}
                  className="px-4 py-2 rounded-lg text-white text-xs font-semibold hover:opacity-95 disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  Update Slug
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Public Card Link
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  aria-label="Public card link"
                  className="flex-1 min-w-0 px-3 py-2 text-xs font-mono rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyToClipboard(shareUrl);
                    if (ok) {
                      setCopiedLink(true);
                      onNotify('Public card link copied.');
                      setTimeout(() => setCopiedLink(false), 1800);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href={shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 ${
                  isNew ? 'opacity-60' : ''
                }`}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Live Card</span>
              </a>
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyToClipboard(shortUrl);
                  if (ok) {
                    setCopiedShort(true);
                    onNotify(`Short card link copied: ${shortUrl}`);
                    setTimeout(() => setCopiedShort(false), 1800);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800"
              >
                {copiedShort ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Link2 className="w-3.5 h-3.5" />}
                <span>{copiedShort ? 'Short Link Copied' : 'Shorten Card Link'}</span>
              </button>
              <a
                href={`mailto:?subject=${encodeURIComponent(`${card.displayName} — Digital Business Card`)}&body=${encodeURIComponent(`Hi,\n\nHere is my digital business card:\n${shareUrl}\n\n${card.displayName}\n${[card.jobTitle, card.companyName].filter(Boolean).join(' · ')}\n${card.phone || ''}`)}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email My Card</span>
              </a>
              <button
                type="button"
                onClick={() => downloadVCard(card)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download .vcf</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 3-Mode Branded Share QR Modal */}
      <ShareCardQrModal
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        card={card}
        onNotify={onNotify}
      />
    </div>
  );
}
