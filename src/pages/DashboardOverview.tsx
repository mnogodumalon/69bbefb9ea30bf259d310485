import { useState, useMemo, useCallback } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import type { Rechnungserfassung } from '@/types/app';
import { LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { formatDate, formatCurrency } from '@/lib/formatters';
import { RechnungserfassungDialog } from '@/components/dialogs/RechnungserfassungDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  IconAlertCircle, IconPlus, IconPencil, IconTrash, IconReceipt, IconSearch, IconTrendingUp,
  IconCalendar, IconAlertTriangle, IconCircleCheck, IconClock, IconCircleX, IconFileText,
} from '@tabler/icons-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';

// Zahlungsstatus config
const STATUS_CONFIG: Record<string, {
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  icon: React.ReactNode;
  order: number;
}> = {
  offen: {
    label: 'Offen',
    color: 'text-amber-700',
    bgColor: 'bg-amber-50',
    borderColor: 'border-amber-200',
    icon: <IconClock size={14} stroke={1.5} className="text-amber-600" />,
    order: 0,
  },
  ueberfaellig: {
    label: 'Überfällig',
    color: 'text-red-700',
    bgColor: 'bg-red-50',
    borderColor: 'border-red-200',
    icon: <IconAlertTriangle size={14} stroke={1.5} className="text-red-600" />,
    order: 1,
  },
  bezahlt: {
    label: 'Bezahlt',
    color: 'text-green-700',
    bgColor: 'bg-green-50',
    borderColor: 'border-green-200',
    icon: <IconCircleCheck size={14} stroke={1.5} className="text-green-600" />,
    order: 2,
  },
  storniert: {
    label: 'Storniert',
    color: 'text-gray-500',
    bgColor: 'bg-gray-50',
    borderColor: 'border-gray-200',
    icon: <IconCircleX size={14} stroke={1.5} className="text-gray-400" />,
    order: 3,
  },
};

const STATUS_KEYS = ['offen', 'ueberfaellig', 'bezahlt', 'storniert'];

function getStatusKey(r: Rechnungserfassung): string {
  const val = r.fields.zahlungsstatus;
  if (!val) return 'offen';
  if (typeof val === 'object' && 'key' in val) return (val as any).key;
  return String(val);
}

function getStatusLabel(r: Rechnungserfassung): string {
  const key = getStatusKey(r);
  return STATUS_CONFIG[key]?.label ?? key;
}

export default function DashboardOverview() {
  const { rechnungserfassung, loading, error, fetchAll } = useDashboardData();

  // ALL hooks must be before early returns
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<Rechnungserfassung | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Rechnungserfassung | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);

  const filtered = useMemo(() => {
    let items = rechnungserfassung;
    if (search.trim()) {
      const q = search.toLowerCase();
      items = items.filter(r =>
        (r.fields.rechnungsnummer ?? '').toLowerCase().includes(q) ||
        (r.fields.aussteller ?? '').toLowerCase().includes(q) ||
        (r.fields.notizen ?? '').toLowerCase().includes(q)
      );
    }
    if (statusFilter) {
      items = items.filter(r => getStatusKey(r) === statusFilter);
    }
    if (categoryFilter) {
      items = items.filter(r => {
        const val = r.fields.kategorie;
        const key = val && typeof val === 'object' && 'key' in val ? (val as any).key : val;
        return key === categoryFilter;
      });
    }
    return items;
  }, [rechnungserfassung, search, statusFilter, categoryFilter]);

  const grouped = useMemo(() => {
    const map: Record<string, Rechnungserfassung[]> = {};
    STATUS_KEYS.forEach(k => { map[k] = []; });
    for (const r of filtered) {
      const key = getStatusKey(r);
      if (!map[key]) map[key] = [];
      map[key].push(r);
    }
    return map;
  }, [filtered]);

  const totalByStatus = useMemo(() => {
    const map: Record<string, number> = {};
    STATUS_KEYS.forEach(k => { map[k] = 0; });
    for (const r of rechnungserfassung) {
      const key = getStatusKey(r);
      map[key] = (map[key] ?? 0) + (r.fields.betrag_brutto ?? r.fields.betrag_netto ?? 0);
    }
    return map;
  }, [rechnungserfassung]);

  const chartData = useMemo(() => {
    const byCategory: Record<string, number> = {};
    for (const r of rechnungserfassung) {
      const val = r.fields.kategorie;
      const label = val && typeof val === 'object' && 'label' in val ? (val as any).label : (val ?? 'Sonstiges');
      byCategory[label] = (byCategory[label] ?? 0) + (r.fields.betrag_brutto ?? r.fields.betrag_netto ?? 0);
    }
    return Object.entries(byCategory)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [rechnungserfassung]);

  const totalOffen = totalByStatus['offen'] ?? 0;
  const totalUeberfaellig = totalByStatus['ueberfaellig'] ?? 0;
  const totalBezahlt = totalByStatus['bezahlt'] ?? 0;
  const gesamtBrutto = rechnungserfassung.reduce(
    (s, r) => s + (r.fields.betrag_brutto ?? r.fields.betrag_netto ?? 0), 0
  );

  const handleDelete = useCallback(async () => {
    if (!deleteTarget) return;
    await LivingAppsService.deleteRechnungserfassungEntry(deleteTarget.record_id);
    fetchAll();
    setDeleteTarget(null);
  }, [deleteTarget, fetchAll]);

  const openCreate = useCallback(() => {
    setEditRecord(null);
    setDialogOpen(true);
  }, []);

  const openEdit = useCallback((r: Rechnungserfassung) => {
    setEditRecord(r);
    setDialogOpen(true);
  }, []);

  const categoryOptions = LOOKUP_OPTIONS.rechnungserfassung?.kategorie ?? [];

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Rechnungsübersicht</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {rechnungserfassung.length} Rechnungen · Gesamt {formatCurrency(gesamtBrutto)}
          </p>
        </div>
        <Button onClick={openCreate} className="shrink-0 gap-2">
          <IconPlus size={16} stroke={1.5} />
          Rechnung erfassen
        </Button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          onClick={() => setStatusFilter(statusFilter === 'offen' ? null : 'offen')}
          className={`rounded-2xl p-4 text-left transition-all border-2 ${
            statusFilter === 'offen'
              ? 'border-amber-400 bg-amber-50 shadow-md'
              : 'border-transparent bg-card shadow hover:shadow-md'
          }`}
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center">
              <IconClock size={16} stroke={1.5} className="text-amber-600" />
            </div>
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Offen</span>
          </div>
          <div className="text-xl font-bold text-amber-700">{formatCurrency(totalOffen)}</div>
          <div className="text-xs text-muted-foreground mt-0.5">{(grouped['offen'] ?? []).length} Rechnungen</div>
        </button>

        <button
          onClick={() => setStatusFilter(statusFilter === 'ueberfaellig' ? null : 'ueberfaellig')}
          className={`rounded-2xl p-4 text-left transition-all border-2 ${
            statusFilter === 'ueberfaellig'
              ? 'border-red-400 bg-red-50 shadow-md'
              : 'border-transparent bg-card shadow hover:shadow-md'
          }`}
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-xl bg-red-100 flex items-center justify-center">
              <IconAlertTriangle size={16} stroke={1.5} className="text-red-600" />
            </div>
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Überfällig</span>
          </div>
          <div className="text-xl font-bold text-red-700">{formatCurrency(totalUeberfaellig)}</div>
          <div className="text-xs text-muted-foreground mt-0.5">{(grouped['ueberfaellig'] ?? []).length} Rechnungen</div>
        </button>

        <button
          onClick={() => setStatusFilter(statusFilter === 'bezahlt' ? null : 'bezahlt')}
          className={`rounded-2xl p-4 text-left transition-all border-2 ${
            statusFilter === 'bezahlt'
              ? 'border-green-400 bg-green-50 shadow-md'
              : 'border-transparent bg-card shadow hover:shadow-md'
          }`}
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-xl bg-green-100 flex items-center justify-center">
              <IconCircleCheck size={16} stroke={1.5} className="text-green-600" />
            </div>
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Bezahlt</span>
          </div>
          <div className="text-xl font-bold text-green-700">{formatCurrency(totalBezahlt)}</div>
          <div className="text-xs text-muted-foreground mt-0.5">{(grouped['bezahlt'] ?? []).length} Rechnungen</div>
        </button>

        <div className="rounded-2xl p-4 bg-card shadow">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center">
              <IconTrendingUp size={16} stroke={1.5} className="text-primary" />
            </div>
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Gesamt</span>
          </div>
          <div className="text-xl font-bold text-foreground">{formatCurrency(gesamtBrutto)}</div>
          <div className="text-xs text-muted-foreground mt-0.5">{rechnungserfassung.length} Rechnungen total</div>
        </div>
      </div>

      {/* Search + Filter Bar */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <IconSearch size={15} stroke={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Suchen nach Nummer, Aussteller..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {categoryOptions.map(opt => (
            <button
              key={opt.key}
              onClick={() => setCategoryFilter(categoryFilter === opt.key ? null : opt.key)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors border ${
                categoryFilter === opt.key
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-background text-muted-foreground border-border hover:border-primary/50'
              }`}
            >
              {opt.label}
            </button>
          ))}
          {(statusFilter || categoryFilter || search) && (
            <button
              onClick={() => { setStatusFilter(null); setCategoryFilter(null); setSearch(''); }}
              className="px-3 py-1 rounded-full text-xs font-medium bg-destructive/10 text-destructive border border-destructive/20 hover:bg-destructive/20 transition-colors"
            >
              Filter zurücksetzen
            </button>
          )}
        </div>
      </div>

      {/* Main: Kanban Board + Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_280px] gap-6">

        {/* Kanban Board */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
          {STATUS_KEYS.map(statusKey => {
            const cfg = STATUS_CONFIG[statusKey];
            const cards = grouped[statusKey] ?? [];
            return (
              <div key={statusKey} className="flex flex-col gap-2 min-w-0">
                {/* Column Header */}
                <div className={`flex items-center justify-between px-3 py-2 rounded-xl ${cfg.bgColor} border ${cfg.borderColor}`}>
                  <div className="flex items-center gap-1.5 min-w-0">
                    {cfg.icon}
                    <span className={`text-xs font-semibold ${cfg.color} truncate`}>{cfg.label}</span>
                  </div>
                  <span className={`text-xs font-bold ${cfg.color} shrink-0`}>{cards.length}</span>
                </div>

                {/* Column total */}
                {cards.length > 0 && (
                  <div className={`text-center text-xs font-semibold ${cfg.color} pb-1`}>
                    {formatCurrency(cards.reduce((s, r) => s + (r.fields.betrag_brutto ?? r.fields.betrag_netto ?? 0), 0))}
                  </div>
                )}

                {/* Cards */}
                <div className="space-y-2">
                  {cards.length === 0 ? (
                    <div className="rounded-xl border-2 border-dashed border-border/50 p-4 text-center">
                      <IconReceipt size={20} stroke={1.5} className="text-muted-foreground/40 mx-auto mb-1" />
                      <p className="text-xs text-muted-foreground">Keine Einträge</p>
                    </div>
                  ) : (
                    cards.map(r => (
                      <InvoiceCard
                        key={r.record_id}
                        record={r}
                        onEdit={() => openEdit(r)}
                        onDelete={() => setDeleteTarget(r)}
                      />
                    ))
                  )}
                </div>

                {/* Add button in Offen column */}
                {statusKey === 'offen' && (
                  <button
                    onClick={openCreate}
                    className="flex items-center justify-center gap-1.5 w-full py-2 rounded-xl border-2 border-dashed border-primary/30 text-xs text-primary/60 hover:border-primary hover:text-primary transition-colors"
                  >
                    <IconPlus size={13} stroke={1.5} />
                    Rechnung hinzufügen
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Right sidebar: chart */}
        <div className="flex flex-col gap-4">
          {/* Category Chart */}
          <div className="bg-card rounded-2xl shadow p-4 overflow-hidden">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
                <IconTrendingUp size={14} stroke={1.5} className="text-primary" />
              </div>
              <h3 className="text-sm font-semibold">Ausgaben nach Kategorie</h3>
            </div>
            {chartData.length === 0 ? (
              <div className="h-32 flex items-center justify-center text-xs text-muted-foreground">Keine Daten</div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={chartData} layout="vertical" margin={{ left: 0, right: 16, top: 0, bottom: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={90}
                    tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    formatter={(v: number) => [formatCurrency(v), 'Betrag']}
                    contentStyle={{
                      backgroundColor: 'var(--background)',
                      border: '1px solid var(--border)',
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                    {chartData.map((_, i) => (
                      <Cell
                        key={i}
                        fill={`hsl(${230 + i * 15}, ${70 - i * 5}%, ${55 + i * 3}%)`}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Recent activity */}
          <div className="bg-card rounded-2xl shadow p-4 overflow-hidden">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
                <IconFileText size={14} stroke={1.5} className="text-primary" />
              </div>
              <h3 className="text-sm font-semibold">Zuletzt erfasst</h3>
            </div>
            <div className="space-y-2">
              {rechnungserfassung.slice(0, 5).map(r => {
                const cfg = STATUS_CONFIG[getStatusKey(r)] ?? STATUS_CONFIG['offen'];
                return (
                  <div
                    key={r.record_id}
                    className="flex items-start gap-2 cursor-pointer group"
                    onClick={() => openEdit(r)}
                  >
                    <div className={`mt-0.5 w-2 h-2 rounded-full shrink-0 ${
                      getStatusKey(r) === 'bezahlt' ? 'bg-green-500' :
                      getStatusKey(r) === 'ueberfaellig' ? 'bg-red-500' :
                      getStatusKey(r) === 'offen' ? 'bg-amber-500' : 'bg-gray-300'
                    }`} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium truncate group-hover:text-primary transition-colors">
                        {r.fields.aussteller ?? r.fields.rechnungsnummer ?? '—'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatCurrency(r.fields.betrag_brutto ?? r.fields.betrag_netto)} · {formatDate(r.fields.rechnungsdatum)}
                      </p>
                    </div>
                  </div>
                );
              })}
              {rechnungserfassung.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-4">Noch keine Rechnungen</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Dialogs */}
      <RechnungserfassungDialog
        open={dialogOpen}
        onClose={() => { setDialogOpen(false); setEditRecord(null); }}
        onSubmit={async (fields) => {
          if (editRecord) {
            await LivingAppsService.updateRechnungserfassungEntry(editRecord.record_id, fields);
          } else {
            await LivingAppsService.createRechnungserfassungEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editRecord?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['Rechnungserfassung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Rechnungserfassung']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Rechnung löschen"
        description={`Soll die Rechnung von „${deleteTarget?.fields.aussteller ?? deleteTarget?.fields.rechnungsnummer ?? 'Unbekannt'}" wirklich gelöscht werden?`}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// Invoice Card Component
function InvoiceCard({
  record,
  onEdit,
  onDelete,
}: {
  record: Rechnungserfassung;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const statusKey = getStatusKey(record);
  const cfg = STATUS_CONFIG[statusKey] ?? STATUS_CONFIG['offen'];
  const brutto = record.fields.betrag_brutto ?? record.fields.betrag_netto;
  const kategorie = record.fields.kategorie;
  const kategorieLabel = kategorie && typeof kategorie === 'object' && 'label' in kategorie
    ? (kategorie as any).label
    : null;

  return (
    <div
      className="bg-card rounded-xl border border-border shadow-sm hover:shadow-md transition-shadow overflow-hidden cursor-pointer"
      onClick={onEdit}
    >
      <div className={`h-1 w-full ${
        statusKey === 'bezahlt' ? 'bg-green-400' :
        statusKey === 'ueberfaellig' ? 'bg-red-400' :
        statusKey === 'offen' ? 'bg-amber-400' : 'bg-gray-300'
      }`} />
      <div className="p-3">
        {/* Top row: aussteller + amount */}
        <div className="flex items-start justify-between gap-1 mb-1.5">
          <div className="min-w-0">
            <p className="text-xs font-semibold truncate text-foreground leading-tight">
              {record.fields.aussteller ?? '—'}
            </p>
            {record.fields.rechnungsnummer && (
              <p className="text-[10px] text-muted-foreground truncate">{record.fields.rechnungsnummer}</p>
            )}
          </div>
          {brutto != null && (
            <span className="text-sm font-bold text-foreground shrink-0">
              {formatCurrency(brutto)}
            </span>
          )}
        </div>

        {/* Meta row */}
        <div className="flex flex-wrap items-center gap-1 mb-2">
          {kategorieLabel && (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-secondary border border-border text-[10px] text-muted-foreground">
              {kategorieLabel}
            </span>
          )}
          {record.fields.faelligkeitsdatum && (
            <span className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground">
              <IconCalendar size={10} stroke={1.5} className="shrink-0" />
              {formatDate(record.fields.faelligkeitsdatum)}
            </span>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between">
          <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded-md ${cfg.bgColor} border ${cfg.borderColor}`}>
            {cfg.icon}
            <span className={`text-[10px] font-medium ${cfg.color}`}>{cfg.label}</span>
          </div>
          <div className="flex gap-1">
            <button
              onClick={e => { e.stopPropagation(); onEdit(); }}
              className="p-1 rounded-lg hover:bg-accent transition-colors"
            >
              <IconPencil size={12} stroke={1.5} className="text-muted-foreground" />
            </button>
            <button
              onClick={e => { e.stopPropagation(); onDelete(); }}
              className="p-1 rounded-lg hover:bg-destructive/10 transition-colors"
            >
              <IconTrash size={12} stroke={1.5} className="text-destructive" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-64 rounded-2xl" />)}
      </div>
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} stroke={1.5} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">{error.message}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>Erneut versuchen</Button>
    </div>
  );
}
