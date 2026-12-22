import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Copy, Database, Download, RefreshCw, Terminal } from 'lucide-react';
import { apiRequest } from '../lib/api';
import {
  CLOUDFLARE_D1_INDEXES_SQL,
  CLOUDFLARE_D1_VERIFY_QUERIES_SQL,
  CLOUDFLARE_WRANGLER_COMMANDS,
  copyToClipboard,
  downloadTextFile,
  stripSqlComments,
} from '../lib/cloudflareSql';

type SqlMode = 'schema' | 'full' | 'indexes' | 'queries';

interface CloudflareD1SqlPanelProps {
  /** Use 'public' on unauthenticated views (AuthPortal), 'admin' inside Admin > Database */
  accessMode: 'public' | 'admin';
  onNotify?: (msg: string, type?: 'success' | 'error') => void;
}

export function CloudflareD1SqlPanel({ accessMode, onNotify }: CloudflareD1SqlPanelProps) {
  const [mode, setMode] = useState<SqlMode>('schema');
  const [sqlCache, setSqlCache] = useState<Partial<Record<SqlMode, string>>>({
    indexes: CLOUDFLARE_D1_INDEXES_SQL,
    queries: CLOUDFLARE_D1_VERIFY_QUERIES_SQL,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedMain, setCopiedMain] = useState(false);
  const [copiedCmdIdx, setCopiedCmdIdx] = useState<number | null>(null);
  const [tableFilter, setTableFilter] = useState('');

  const loadSql = useCallback(
    async (targetMode: SqlMode, force = false) => {
      if (targetMode === 'indexes' || targetMode === 'queries') {
        return;
      }
      if (!force && sqlCache[targetMode]) {
        return;
      }
      setLoading(true);
      setError('');
      try {
        if (targetMode === 'schema') {
          try {
            const res = await apiRequest<{ sql: string }>('/api/public/cloudflare-sql', {
              skipAuthCheck: true,
            });
            if (res?.sql) {
              setSqlCache((prev) => ({ ...prev, schema: res.sql }));
              return;
            }
          } catch {
            // Static asset fallback works on pure Cloudflare Pages without API binding
          }
          const staticRes = await fetch('/cloudflare-d1-schema.sql');
          if (!staticRes.ok) {
            throw new Error(`Unable to load Cloudflare D1 schema (${staticRes.status})`);
          }
          const text = await staticRes.text();
          setSqlCache((prev) => ({ ...prev, schema: text }));
          return;
        }

        if (targetMode === 'full' && accessMode === 'admin') {
          const res = await apiRequest<{ sql: string }>('/api/admin/database/cloudflare-sql?mode=full');
          setSqlCache((prev) => ({ ...prev, full: res.sql }));
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to generate Cloudflare D1 SQL.';
        setError(msg);
        onNotify?.(msg, 'error');
      } finally {
        setLoading(false);
      }
    },
    [accessMode, onNotify, sqlCache]
  );

  useEffect(() => {
    void loadSql(mode);
  }, [loadSql, mode]);

  const activeSql = sqlCache[mode] ?? '';

  const filteredSql = useMemo(() => {
    const query = tableFilter.trim().toLowerCase();
    if (!query || mode !== 'schema') return activeSql;
    const blocks = activeSql.split(/\n(?=CREATE TABLE|CREATE INDEX)/);
    const matches = blocks.filter((b) => b.toLowerCase().includes(query));
    return matches.length > 0
      ? matches.join('\n').trim()
      : `-- No table or index definitions match "${tableFilter.trim()}"`;
  }, [activeSql, mode, tableFilter]);

  const lineCount = useMemo(
    () => (activeSql ? activeSql.split('\n').length : 0),
    [activeSql]
  );
  const byteSizeLabel = useMemo(() => {
    const bytes = new Blob([activeSql]).size;
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  }, [activeSql]);

  async function handleCopySql() {
    if (!filteredSql) return;
    const cleanSql = stripSqlComments(filteredSql);
    const ok = await copyToClipboard(cleanSql);
    if (ok) {
      setCopiedMain(true);
      onNotify?.('Comment-free Cloudflare D1 SQL copied to clipboard.');
      setTimeout(() => setCopiedMain(false), 2000);
    } else {
      onNotify?.('Clipboard access was blocked. Select the SQL text and press Ctrl+C.', 'error');
    }
  }

  function handleDownloadSql() {
    if (!activeSql) return;
    const stamp = new Date().toISOString().slice(0, 10);
    const fileMap: Record<SqlMode, string> = {
      schema: `kscat-erp-d1-schema-${stamp}.sql`,
      full: `kscat-erp-d1-full-${stamp}.sql`,
      indexes: `kscat-erp-d1-indexes-${stamp}.sql`,
      queries: `kscat-erp-d1-queries-${stamp}.sql`,
    };
    downloadTextFile(fileMap[mode], activeSql);
    onNotify?.(`Downloaded ${fileMap[mode]}`);
  }

  async function handleCopyCommand(cmd: string, idx: number) {
    const ok = await copyToClipboard(cmd);
    if (ok) {
      setCopiedCmdIdx(idx);
      onNotify?.('Wrangler command copied.');
      setTimeout(() => setCopiedCmdIdx(null), 1800);
    }
  }

  const tabs: Array<{ key: SqlMode; label: string }> = [
    { key: 'schema', label: 'Schema DDL' },
    ...(accessMode === 'admin' ? [{ key: 'full' as SqlMode, label: 'Schema + Live Data' }] : []),
    { key: 'indexes', label: 'Indexes' },
    { key: 'queries', label: 'Verify Queries' },
  ];

  return (
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200/70 dark:border-orange-900/50 text-orange-700 dark:text-orange-400 flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Cloudflare D1 SQL Query
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed max-w-2xl">
              Comment-free SQLite/D1 SQL with no transaction wrappers—safe to paste directly into the single-line Cloudflare D1 Console or run with Wrangler CLI.
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
              <span>85 tables</span>
              <span aria-hidden="true">·</span>
              <span>31 indexes</span>
              <span aria-hidden="true">·</span>
              <span>{lineCount.toLocaleString()} lines</span>
              <span aria-hidden="true">·</span>
              <span>{byteSizeLabel}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {(mode === 'schema' || mode === 'full') && (
            <button
              type="button"
              onClick={() => void loadSql(mode, true)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadSql}
            disabled={!activeSql || loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download .sql</span>
          </button>
          <button
            type="button"
            onClick={handleCopySql}
            disabled={!filteredSql || loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-orange-700 hover:bg-orange-800 text-white text-xs font-semibold disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {copiedMain ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedMain ? 'Copied SQL' : 'Copy SQL'}</span>
          </button>
        </div>
      </div>

      {/* Mode Selector + Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-800/80 overflow-x-auto max-w-full"
          role="tablist"
          aria-label="Cloudflare D1 SQL view"
        >
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={mode === t.key}
              onClick={() => setMode(t.key)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === t.key
                  ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {mode === 'schema' && (
          <input
            type="search"
            value={tableFilter}
            onChange={(e) => setTableFilter(e.target.value)}
            placeholder="Filter table or index (e.g. invoices)"
            aria-label="Filter SQL tables or indexes"
            className="w-full sm:w-64 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-600"
          />
        )}
      </div>

      {error && (
        <div className="p-3 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Copyable SQL Code Viewer */}
      <div className="relative rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-950 text-zinc-100 overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-zinc-800 bg-zinc-900/80 text-[11px] font-mono text-zinc-400">
          <span className="truncate">
            {mode === 'schema'
              ? 'cloudflare/schema.sql'
              : mode === 'full'
                ? 'kscat-erp-d1-full.sql (schema + redacted data)'
                : mode === 'indexes'
                  ? 'cloudflare/indexes.sql'
                  : 'verify-d1-queries.sql'}
          </span>
          <button
            type="button"
            onClick={handleCopySql}
            disabled={!filteredSql || loading}
            className="inline-flex items-center gap-1 text-zinc-300 hover:text-white disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {copiedMain ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedMain ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        <div className="max-h-80 overflow-auto p-4">
          {loading ? (
            <div className="py-10 text-center text-xs font-mono text-zinc-400">
              Generating Cloudflare D1 SQL...
            </div>
          ) : (
            <pre className="text-[11px] sm:text-xs font-mono leading-relaxed whitespace-pre text-zinc-200 select-all">
              {filteredSql}
            </pre>
          )}
        </div>
      </div>

      {/* Wrangler CLI Quick Setup Commands */}
      <div className="pt-1 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
          <Terminal className="w-3.5 h-3.5 text-zinc-500" />
          <span>Cloudflare Wrangler CLI Deployment Commands</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {CLOUDFLARE_WRANGLER_COMMANDS.map((item, idx) => (
            <div
              key={item.label}
              className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3 flex items-start justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                  {item.label}
                </div>
                <code className="mt-1 block text-[11px] font-mono text-zinc-900 dark:text-zinc-100 break-all">
                  {item.command}
                </code>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyCommand(item.command, idx)}
                aria-label={`Copy ${item.label}`}
                className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 shrink-0"
              >
                {copiedCmdIdx === idx ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
