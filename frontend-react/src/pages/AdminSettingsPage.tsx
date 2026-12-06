import React, { useEffect, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { api } from '../services/api';
import type { SystemSetting } from '../types';
import { StudioLayout } from '../components/Studio';
import { Empty, Spinner, useToast } from '../components/ui';
import { relTime } from '../lib/kaigi';

export const AdminSettingsPage: React.FC = () => {
  const toast = useToast();
  const [items, setItems] = useState<SystemSetting[]>([]);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  const load = () => api.getSettings().then((r) => {
    if (r.success && r.data) { setItems(r.data); setDraft(Object.fromEntries(r.data.map((s) => [s.settingKey, s.settingValue]))); }
  }).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const save = async (s: SystemSetting) => {
    setSaving(s.settingKey);
    const r = await api.updateSetting(s.settingKey, draft[s.settingKey]);
    setSaving(null);
    if (r.success) { toast(`${s.settingKey} updated`); load(); } else toast(r.message || 'Could not save', true);
  };

  return (
    <StudioLayout kind="admin" title="Platform settings" subtitle="Geofence radius, GPS accuracy ceiling, dispute thresholds and fees. Changes apply immediately.">
      {loading ? <Spinner /> : items.length === 0 ? <Empty icon={<SlidersHorizontal size={26} />} title="No settings" /> : (
        <div className="card mb-10">
          {items.map((s) => {
            const dirty = draft[s.settingKey] !== s.settingValue;
            return (
              <div key={s.settingKey} className="flex flex-wrap items-center gap-3 p-4" style={{ borderBottom: '1px solid var(--line)' }}>
                <div className="flex-1 min-w-[220px]">
                  <span className="block t-mono" style={{ fontWeight: 600, fontSize: 13.5 }}>{s.settingKey}</span>
                  {s.description && <span className="t-sm muted block">{s.description}</span>}
                  <span className="t-xs muted">Updated {relTime(s.updatedAt)}</span>
                </div>
                <input className="input" style={{ width: 180 }} aria-label={s.settingKey} value={draft[s.settingKey] ?? ''} onChange={(e) => setDraft({ ...draft, [s.settingKey]: e.target.value })} />
                <button type="button" className="btn dark sm tap" disabled={!dirty || saving === s.settingKey} onClick={() => save(s)}>{saving === s.settingKey && <span className="mini-spin" />}Save</button>
              </div>
            );
          })}
        </div>
      )}
    </StudioLayout>
  );
};
