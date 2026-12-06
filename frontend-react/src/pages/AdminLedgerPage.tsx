import React, { useEffect, useState } from 'react';
import { BookOpen, RefreshCw } from 'lucide-react';
import { api } from '../services/api';
import type { LedgerEntry } from '../types';
import { StudioLayout } from '../components/Studio';
import { Empty, Spinner } from '../components/ui';
import { inr } from '../lib/kaigi';

const TYPE_BADGE: Record<string, string> = {
  TICKET_SALE_HELD: 'invited', PLATFORM_COMMISSION: 'past', DISPUTE_FREEZE: 'danger', AUTO_REFUND: 'pending', PAYOUT_RELEASED: 'going', HOST_PAYOUT_RELEASED: 'going'
};

export const AdminLedgerPage: React.FC = () => {
  const [rows, setRows] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const load = () => { setLoading(true); api.getLedger().then((r) => r.success && r.data && setRows(r.data)).finally(() => setLoading(false)); };
  useEffect(load, []);

  return (
    <StudioLayout kind="admin" title="Audit ledger" subtitle="Double-entry, append-only record of every escrow movement."
                  actions={<button type="button" className="btn light sm tap" onClick={load}><RefreshCw size={16} />Refresh</button>}>
      {loading ? <Spinner /> : rows.length === 0 ? <Empty icon={<BookOpen size={26} />} title="No ledger entries yet" /> : (
        <div className="card overflow-x-auto mb-10">
          <table className="tbl">
            <thead><tr><th>When</th><th>Type</th><th>From</th><th>To</th><th style={{ textAlign: 'right' }}>Amount</th><th>Transaction</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap">{new Date(r.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                  <td><span className={`badge ${TYPE_BADGE[r.entryType] || 'past'}`}>{r.entryType.replace(/_/g, ' ').toLowerCase()}</span></td>
                  <td className="t-mono" style={{ fontSize: 12 }}>{r.accountFrom}</td>
                  <td className="t-mono" style={{ fontSize: 12 }}>{r.accountTo}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }} className="whitespace-nowrap">{r.currency === 'INR' || !r.currency ? inr(r.amount) : `${r.amount} ${r.currency}`}</td>
                  <td className="t-mono muted" style={{ fontSize: 12 }} title={r.idempotencyKey}>{r.transactionId}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </StudioLayout>
  );
};
