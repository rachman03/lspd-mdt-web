import React, { useState } from 'react';
import { useMdt } from '../context/MdtContext';
import { OfficerDivision, OfficerRank } from '../types';
import { ShieldAlert, Search, Eye, FileCode, RefreshCw } from 'lucide-react';

const payloadLabels: Record<string, string> = {
  id: 'ID Data',
  title: 'Judul',
  date: 'Tanggal',
  timestamp: 'Waktu',
  suspectId: 'ID Terduga',
  suspectName: 'Nama Terduga',
  officerName: 'Nama Petugas',
  officerBadge: 'Lencana Petugas',
  totalFine: 'Total Denda',
  totalJailTime: 'Lama Tahanan',
  description: 'Deskripsi',
  isProcessed: 'Status Diproses',
  assistingOfficers: 'Petugas Pendamping',
  imageUrl: 'Foto / Lampiran',
};

const getPayloadData = (jsonStr?: string) => {
  if (!jsonStr) return { entries: [] as [string, unknown][], raw: '' };
  try {
    const value: unknown = JSON.parse(jsonStr);
    const entries: [string, unknown][] =
      value !== null && typeof value === 'object' && !Array.isArray(value)
        ? Object.entries(value)
        : [['detail', value]];
    return { entries, raw: JSON.stringify(value, null, 2) };
  } catch {
    return { entries: [['detail', jsonStr] as [string, unknown]], raw: jsonStr };
  }
};

const getPayloadLabel = (key: string) =>
  payloadLabels[key] ??
  key.replace(/([A-Z])/g, ' $1').replace(/[_-]/g, ' ').replace(/^./, (letter) => letter.toUpperCase());

const formatPayloadValue = (key: string, value: unknown): string => {
  if (value === null || value === undefined || value === '') return 'Tidak tersedia';
  if (typeof value === 'boolean') return value ? 'Ya' : 'Tidak';
  if (typeof value === 'number') return new Intl.NumberFormat('id-ID').format(value);
  if (typeof value === 'string') {
    if (/(date|time|timestamp|At)$/i.test(key)) {
      const date = new Date(value);
      if (!Number.isNaN(date.getTime())) return date.toLocaleString('id-ID');
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.length
      ? value.map((item) => typeof item === 'object' && item !== null ? JSON.stringify(item) : String(item)).join(', ')
      : 'Tidak ada data';
  }
  return JSON.stringify(value, null, 2);
};

export const ActivityLogView: React.FC = () => {
  const { activityLogs, currentOfficer } = useMdt();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedActionFilter, setSelectedActionFilter] = useState<string>('ALL');
  const [selectedModuleFilter, setSelectedModuleFilter] = useState<string>('ALL');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const canViewAuditLogs =
    currentOfficer?.rank === OfficerRank.ADMINISTRATOR ||
    currentOfficer?.rank === OfficerRank.CHIEF ||
    currentOfficer?.division === OfficerDivision.INTERNAL_AFFAIRS;
  const accessLabel = currentOfficer?.rank === OfficerRank.ADMINISTRATOR
    ? 'ADMINISTRATOR'
    : currentOfficer?.rank === OfficerRank.CHIEF
      ? 'CHIEF OF POLICE'
      : 'INTERNAL AFFAIRS';

  if (!canViewAuditLogs) {
    return (
      <div className="max-w-xl rounded border border-slate-800 bg-slate-950 p-5" id="logs-unauthorized-card">
        <h2 className="mb-2 flex items-center gap-2 font-semibold text-white">
          <ShieldAlert className="h-4 w-4 text-rose-400" />
          Akses log audit dibatasi
        </h2>
        <p className="text-sm text-slate-400">
          Hanya Chief of Police, Administrator, dan anggota Internal Affairs yang dapat melihat log aktivitas.
        </p>
      </div>
    );
  }

  // Filtering
  const filteredLogs = activityLogs.filter((log) => {
    const q = searchQuery.toLowerCase();
    const matchSearch =
      log.description.toLowerCase().includes(q) ||
      log.officerName.toLowerCase().includes(q) ||
      log.officerBadge.toLowerCase().includes(q) ||
      log.id.toLowerCase().includes(q);

    const matchAction = selectedActionFilter === 'ALL' || log.action === selectedActionFilter;
    const matchModule = selectedModuleFilter === 'ALL' || log.module === selectedModuleFilter;

    return matchSearch && matchAction && matchModule;
  });
  const getActionColor = (action: string) => {
    switch (action) {
      case 'CREATE':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case 'UPDATE':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
      case 'DELETE':
        return 'bg-red-550/25 text-red-400 border-red-900/40';
      case 'LOGIN':
        return 'bg-sky-500/10 text-sky-400 border-sky-500/20';
      case 'LOGOUT':
        return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
      default:
        return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
    }
  };

  const getModuleLabel = (mod: string) => {
    switch (mod) {
      case 'CITIZENS': return 'WARGA SIPIL';
      case 'VEHICLES': return 'KENDARAAN';
      case 'REPORTS': return 'LAPORAN KASUS';
      case 'DETAINEES': return 'RETAHANAN (SEL)';
      case 'EVIDENCE': return 'BARANG BUKTI';
      case 'OFFICERS': return 'ANGGOTA';
      case 'WARRANTS': return 'SURAT WARRANT/DPO';
      case 'SYSTEM': return 'SISTEM MDT';
      default: return mod;
    }
  };

  return (
    <div className="space-y-4 text-sm text-slate-300" id="activity-log-dashboard">
      <header>
        <h1 className="font-semibold text-white">Log Aktivitas</h1>
        <p className="mt-1 text-xs text-slate-400">
          Riwayat perubahan data MDT. Akses: {accessLabel}.
        </p>
      </header>

      {/* Control Panel: Search & Filters */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
          <input
            type="text"
            placeholder="Cari deskripsi, nama petugas, atau badge lencana..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
          />
        </div>

        {/* Action filter */}
        <div>
          <select
            value={selectedActionFilter}
            onChange={(e) => setSelectedActionFilter(e.target.value)}
            aria-label="Filter jenis aktivitas"
            className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-300 focus:border-sky-500 focus:outline-none"
          >
            <option value="ALL">SEMUA AKSI</option>
            <option value="CREATE">CREATE (TAMBAH)</option>
            <option value="UPDATE">UPDATE (EDIT)</option>
            <option value="DELETE">DELETE (HAPUS)</option>
            <option value="LOGIN">LOGIN MASUK</option>
            <option value="LOGOUT">LOGOUT KELUAR</option>
          </select>
        </div>

        {/* Module filter */}
        <div>
          <select
            value={selectedModuleFilter}
            onChange={(e) => setSelectedModuleFilter(e.target.value)}
            aria-label="Filter modul"
            className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-300 focus:border-sky-500 focus:outline-none"
          >
            <option value="ALL">SEMUA MODUL</option>
            <option value="CITIZENS">WARGA SIPIL</option>
            <option value="VEHICLES">KENDARAAN</option>
            <option value="REPORTS">LAPORAN KASUS</option>
            <option value="DETAINEES">RETAHANAN (SEL)</option>
            <option value="EVIDENCE">BARANG BUKTI</option>
            <option value="OFFICERS">ANGGOTA LSPD</option>
            <option value="WARRANTS">SURAT WARRANT/DPO</option>
            <option value="SYSTEM">SISTEM MDT</option>
          </select>
        </div>

        {/* Reset */}
        <div>
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedActionFilter('ALL');
              setSelectedModuleFilter('ALL');
            }}
            className="flex w-full items-center justify-center gap-2 rounded border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-300 hover:bg-slate-900"
            title="Hapus filter"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Hapus filter
          </button>
        </div>
      </div>

      <section className="overflow-hidden rounded border border-slate-800" aria-label="Daftar log aktivitas">
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950 px-3 py-2 text-xs">
          <span className="font-medium text-white">Aktivitas ({filteredLogs.length})</span>
          <span className="text-slate-500">Terbaru di atas</span>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="p-5 text-center text-xs text-slate-500">
            Tidak ada aktivitas yang cocok dengan filter.
          </div>
        ) : (
          <div className="divide-y divide-slate-800">
            {filteredLogs.map((log) => {
              const isExpanded = expandedLogId === log.id;
              const payload = getPayloadData(log.details);
              return (
                <article key={log.id} className="space-y-2 p-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${getActionColor(log.action)}`}>
                        {log.action}
                      </span>
                      <span className="text-xs text-slate-400">{getModuleLabel(log.module)}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                      <span>Petugas: LSPD-{log.officerBadge}</span>
                      <span>{new Date(log.timestamp).toLocaleString('id-ID')}</span>
                      <button
                        onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                        aria-expanded={isExpanded}
                        className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-slate-300 hover:bg-slate-900"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        {isExpanded ? 'Tutup detail' : 'Lihat detail'}
                      </button>
                    </div>
                  </div>

                  <p className="text-sm text-white">{log.description}</p>

                  {isExpanded && (
                    <div className="space-y-3 border-t border-slate-800 pt-3">
                      <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                        <FileCode className="h-4 w-4" />
                        Detail aktivitas
                      </div>
                      {payload.entries.length ? (
                        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {payload.entries.map(([key, value]) => (
                            <div key={key} className="min-w-0 rounded border border-slate-800 bg-slate-950 p-2">
                              <dt className="mb-1 text-xs text-slate-500">{getPayloadLabel(key)}</dt>
                              <dd className="max-h-28 overflow-y-auto whitespace-pre-wrap break-words text-xs text-slate-200">
                                {formatPayloadValue(key, value)}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      ) : (
                        <p className="text-xs text-slate-500">Tidak ada detail tambahan.</p>
                      )}
                      {payload.raw && (
                        <details>
                          <summary className="cursor-pointer text-xs text-sky-400">Lihat data mentah</summary>
                          <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap break-words rounded border border-slate-800 bg-slate-950 p-2 text-xs text-slate-300">
                            <code>{payload.raw}</code>
                          </pre>
                        </details>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
