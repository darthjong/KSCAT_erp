export const CLOUDFLARE_D1_INDEXES_SQL = `-- KSCAT-ERP Cloudflare D1 Performance Indexes (29 indexes)
CREATE INDEX IF NOT EXISTS idx_users_role_id ON users(role_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_module ON audit_logs(module);
CREATE INDEX IF NOT EXISTS idx_contacts_third_party ON contacts(third_party_id);
CREATE INDEX IF NOT EXISTS idx_stock_levels_product ON stock_levels(product_id);
CREATE INDEX IF NOT EXISTS idx_stock_levels_warehouse ON stock_levels(warehouse_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_product ON stock_movements(product_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_created ON stock_movements(created_at);
CREATE INDEX IF NOT EXISTS idx_opportunities_party ON opportunities(third_party_id);
CREATE INDEX IF NOT EXISTS idx_opportunities_stage ON opportunities(stage);
CREATE INDEX IF NOT EXISTS idx_proposals_party ON proposals(third_party_id);
CREATE INDEX IF NOT EXISTS idx_sales_orders_party ON sales_orders(third_party_id);
CREATE INDEX IF NOT EXISTS idx_sales_orders_status ON sales_orders(status);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_party ON purchase_orders(third_party_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_status ON purchase_orders(status);
CREATE INDEX IF NOT EXISTS idx_invoices_party ON invoices(third_party_id);
CREATE INDEX IF NOT EXISTS idx_invoices_type_status ON invoices(invoice_type, status);
CREATE INDEX IF NOT EXISTS idx_invoices_due_date ON invoices(due_date);
CREATE INDEX IF NOT EXISTS idx_bank_tx_account ON bank_transactions(bank_account_id);
CREATE INDEX IF NOT EXISTS idx_bank_tx_date ON bank_transactions(tx_date);
CREATE INDEX IF NOT EXISTS idx_journal_entries_date ON journal_entries(entry_date);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_leave_requests_employee ON leave_requests(employee_id);
CREATE INDEX IF NOT EXISTS idx_expense_reports_status ON expense_reports(status);
CREATE INDEX IF NOT EXISTS idx_attendance_logs_employee ON attendance_logs(employee_id);
CREATE INDEX IF NOT EXISTS idx_payslips_employee ON payslips(employee_id);`;

export const CLOUDFLARE_D1_VERIFY_QUERIES_SQL = `-- KSCAT-ERP — Quick Cloudflare D1 Inspection & Reporting Queries
-- Safe to copy & paste into the Cloudflare D1 Console (Studio -> Console)

-- 1. List all ERP tables created in D1
SELECT name AS table_name
FROM sqlite_master
WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'
ORDER BY name;

-- 2. Verify all performance indexes
SELECT name AS index_name, tbl_name AS table_name
FROM sqlite_master
WHERE type = 'index' AND name LIKE 'idx_%'
ORDER BY tbl_name, name;

-- 3. Core operational row counts
SELECT 'users' AS tbl, COUNT(*) AS rows FROM users
UNION ALL SELECT 'third_parties', COUNT(*) FROM third_parties
UNION ALL SELECT 'products', COUNT(*) FROM products
UNION ALL SELECT 'sales_orders', COUNT(*) FROM sales_orders
UNION ALL SELECT 'purchase_orders', COUNT(*) FROM purchase_orders
UNION ALL SELECT 'invoices', COUNT(*) FROM invoices
UNION ALL SELECT 'employees', COUNT(*) FROM employees
UNION ALL SELECT 'tickets', COUNT(*) FROM tickets
UNION ALL SELECT 'audit_logs', COUNT(*) FROM audit_logs;

-- 4. Open receivables & payables snapshot
SELECT
  invoice_type,
  status,
  COUNT(*) AS invoice_count,
  ROUND(SUM(total_ttc - amount_paid), 2) AS balance_due
FROM invoices
WHERE status IN ('validated', 'partial')
GROUP BY invoice_type, status
ORDER BY invoice_type, status;

-- 5. Low stock SKU alert check
SELECT
  p.ref,
  p.name,
  p.min_stock,
  COALESCE(SUM(sl.quantity), 0) AS on_hand
FROM products p
LEFT JOIN stock_levels sl ON sl.product_id = p.id
WHERE p.product_type = 'product'
GROUP BY p.id
HAVING on_hand < p.min_stock
ORDER BY (p.min_stock - on_hand) DESC;

-- 6. Recent audit log trail
SELECT created_at, user_email, module, action, entity_ref, severity
FROM audit_logs
ORDER BY id DESC
LIMIT 25;`;

export const CLOUDFLARE_WRANGLER_COMMANDS = [
  {
    label: '1. Create Cloudflare D1 database',
    command: 'npx wrangler d1 create kscat-erp-db',
  },
  {
    label: '2. Apply schema + indexes to remote D1',
    command: 'npx wrangler d1 execute kscat-erp-db --file=./cloudflare/schema.sql --remote',
  },
  {
    label: '3. Verify tables created in D1',
    command:
      'npx wrangler d1 execute kscat-erp-db --command="SELECT COUNT(*) AS tables FROM sqlite_master WHERE type=\'table\' AND name NOT LIKE \'sqlite_%\';" --remote',
  },
  {
    label: '4. Build & deploy to Cloudflare Pages',
    command: 'npm run build && npx wrangler pages deploy dist --project-name=kscat-erp',
  },
];

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below for iframe / restricted clipboard contexts
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function downloadTextFile(filename: string, content: string, mime = 'application/sql;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
