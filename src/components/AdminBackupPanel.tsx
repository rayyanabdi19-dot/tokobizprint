import { ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  History,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { formatBytes, formatDateTimeId } from '../lib/constants';
import {
  createDatabaseBackup,
  deleteDatabaseBackup,
  fetchDatabaseBackupsAdmin,
  parseAndValidateBackupJson,
  restoreDatabaseBackup,
} from '../lib/storeService';
import type { DatabaseBackup } from '../types';

interface AdminBackupPanelProps {
  onRestored: () => Promise<void>;
}

export function AdminBackupPanel({ onRestored }: AdminBackupPanelProps) {
  const [backups, setBackups] = useState<DatabaseBackup[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [label, setLabel] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [confirmRollbackId, setConfirmRollbackId] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<{
    label: string;
    settings: DatabaseBackup['settings'];
    categories: DatabaseBackup['categories'];
    products: DatabaseBackup['products'];
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadBackups = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchDatabaseBackupsAdmin();
      setBackups(list);
    } catch {
      setError('Gagal memuat riwayat backup. Periksa koneksi Anda lalu coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBackups();
  }, []);

  const triggerJsonDownload = (backup: {
    label: string;
    settings: DatabaseBackup['settings'];
    categories: DatabaseBackup['categories'];
    products: DatabaseBackup['products'];
  }) => {
    const payload = JSON.stringify(
      {
        version: '2.0',
        exportedAt: new Date().toISOString(),
        label: backup.label,
        settings: backup.settings,
        categories: backup.categories,
        products: backup.products,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `bizprint-backup-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCreateBackup = async (alsoDownload = false) => {
    setWorking(true);
    setError('');
    setNotice('');
    try {
      const created = await createDatabaseBackup(label);
      setLabel('');
      if (alsoDownload) {
        triggerJsonDownload(created);
      }
      setNotice(
        alsoDownload
          ? `Backup "${created.label}" disimpan ke database & diunduh sebagai file JSON.`
          : `Backup "${created.label}" berhasil disimpan (${created.productCount} produk, ${created.categoryCount} kategori).`
      );
      await loadBackups();
    } catch (err) {
      if (err instanceof Error && err.message === 'BACKUP_TOO_LARGE') {
        setError(
          'Ukuran snapshot melebihi batas satu dokumen database. Gunakan ekspor JSON lokal untuk katalog sangat besar.'
        );
      } else {
        setError('Gagal membuat backup database. Silakan coba lagi.');
      }
    } finally {
      setWorking(false);
    }
  };

  const handleRollback = async (target: {
    label: string;
    settings: DatabaseBackup['settings'];
    categories: DatabaseBackup['categories'];
    products: DatabaseBackup['products'];
  }) => {
    setWorking(true);
    setError('');
    setNotice('');
    try {
      await restoreDatabaseBackup(target);
      setConfirmRollbackId(null);
      setPendingImport(null);
      setNotice(
        `Rollback ke "${target.label}" berhasil. Snapshot pengaman otomatis dibuat sebelum perubahan diterapkan.`
      );
      await loadBackups();
      await onRestored();
    } catch {
      setError('Gagal menjalankan rollback. Data Anda tetap aman — silakan coba lagi.');
    } finally {
      setWorking(false);
    }
  };

  const handleDelete = async (backup: DatabaseBackup) => {
    setWorking(true);
    setError('');
    setNotice('');
    try {
      await deleteDatabaseBackup(backup.id, backup.label);
      setNotice(`Backup "${backup.label}" dihapus.`);
      await loadBackups();
    } catch {
      setError('Gagal menghapus backup.');
    } finally {
      setWorking(false);
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setNotice('');
    try {
      if (file.size > 2 * 1024 * 1024) {
        throw new Error('Ukuran file backup maksimal 2MB.');
      }
      const text = await file.text();
      const validated = parseAndValidateBackupJson(text);
      setPendingImport(validated);
      setConfirmRollbackId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File backup tidak dapat dibaca.');
    }
  };

  return (
    <section className="max-w-4xl bg-surface rounded-xl border border-outline p-5 sm:p-6 flex flex-col gap-5">
      <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-outline">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-on-surface">
              Backup Database &amp; Rollback 1-Klik
            </h2>
            <p className="text-xs text-on-surface-muted mt-0.5 leading-relaxed">
              Simpan snapshot pengaturan toko, kategori, dan produk sebelum migrasi atau rilis besar. Setiap rollback otomatis membuat backup pengaman terlebih dahulu.
            </p>
          </div>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-error-container text-on-error-container border border-error text-sm flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="p-3.5 rounded-lg bg-success-container text-on-success-container border border-success text-sm flex items-start gap-2"
        >
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {/* Action Controls */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Label snapshot (contoh: Sebelum rilis v2.0)"
          className="flex-1 px-3.5 py-2.5 rounded-lg border border-outline-strong text-base sm:text-sm focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
        />
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <button
            type="button"
            disabled={working}
            onClick={() => void handleCreateBackup(false)}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 min-h-[42px] rounded-lg bg-ink text-on-ink text-xs font-semibold hover:opacity-90 disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            <Database className="w-4 h-4" aria-hidden="true" />
            <span>{working ? 'Memproses...' : 'Backup Sekarang'}</span>
          </button>
          <button
            type="button"
            disabled={working}
            onClick={() => void handleCreateBackup(true)}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 min-h-[42px] rounded-lg border border-outline-strong bg-surface text-on-surface text-xs font-semibold hover:bg-surface-muted disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Unduh JSON</span>
          </button>
          <button
            type="button"
            disabled={working}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 px-4 min-h-[42px] rounded-lg border border-outline-strong bg-surface text-on-surface text-xs font-semibold hover:bg-surface-muted disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Impor</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleImportFile(e)}
            className="hidden"
          />
        </div>
      </div>

      {/* Inline confirmation for imported JSON */}
      {pendingImport && (
        <div className="rounded-lg border border-warning bg-warning-container p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-on-warning-container min-w-0">
            <p className="font-semibold break-words">
              Konfirmasi rollback dari file: &ldquo;{pendingImport.label}&rdquo;
            </p>
            <p className="text-xs mt-0.5">
              Berisi {pendingImport.products.length} produk &amp; {pendingImport.categories.length}{' '}
              kategori. Backup pengaman otomatis akan disimpan terlebih dahulu.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={working}
              onClick={() => setPendingImport(null)}
              className="px-3.5 min-h-[38px] rounded-lg border border-outline-strong bg-surface text-on-surface text-xs font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={working}
              onClick={() => void handleRollback(pendingImport)}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover disabled:opacity-60 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{working ? 'Memulihkan...' : 'Pulihkan Sekarang'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Snapshot History */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="inline-flex items-center gap-2 text-xs font-semibold text-on-surface uppercase tracking-wide">
            <History className="w-3.5 h-3.5" aria-hidden="true" />
            Riwayat Snapshot ({backups.length})
          </h3>
          <button
            type="button"
            disabled={loading || working}
            onClick={() => void loadBackups()}
            className="text-xs font-medium text-on-surface-muted hover:text-on-surface cursor-pointer"
          >
            Muat ulang
          </button>
        </div>

        {loading ? (
          <div className="rounded-lg border border-outline bg-surface-muted p-6 text-center text-xs text-on-surface-muted animate-pulse">
            Memuat daftar snapshot backup...
          </div>
        ) : backups.length === 0 ? (
          <div className="rounded-lg border border-outline bg-surface-muted p-6 text-center flex flex-col items-center gap-1.5">
            <p className="text-sm font-semibold text-on-surface">Belum ada snapshot tersimpan</p>
            <p className="text-xs text-on-surface-muted max-w-md">
              Klik &ldquo;Backup Sekarang&rdquo; sebelum mengubah katalog secara massal atau merilis pembaruan agar Anda bisa kembali dalam 1 klik.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-outline rounded-lg border border-outline bg-surface overflow-hidden">
            {backups.map((b) => {
              const isConfirming = confirmRollbackId === b.id;
              return (
                <li
                  key={b.id}
                  className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-on-surface break-words">{b.label}</p>
                    <p className="text-xs text-on-surface-muted mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono tabular-nums">
                      <span>{formatDateTimeId(b.createdAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{b.productCount} produk</span>
                      <span aria-hidden="true">·</span>
                      <span>{b.categoryCount} kategori</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatBytes(b.byteSize)}</span>
                    </p>
                  </div>

                  {isConfirming ? (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={working}
                        onClick={() => setConfirmRollbackId(null)}
                        className="px-3 min-h-[38px] rounded-lg border border-outline-strong bg-surface text-xs font-medium text-on-surface cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={working}
                        onClick={() => void handleRollback(b)}
                        className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover disabled:opacity-60 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{working ? 'Rollback...' : 'Konfirmasi Rollback'}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={working}
                        onClick={() => {
                          setPendingImport(null);
                          setConfirmRollbackId(b.id);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover disabled:opacity-60 whitespace-nowrap cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Rollback 1-Klik</span>
                      </button>
                      <button
                        type="button"
                        disabled={working}
                        aria-label={`Unduh ${b.label}`}
                        onClick={() => triggerJsonDownload(b)}
                        className="w-10 h-[38px] flex items-center justify-center rounded-lg border border-outline-strong text-on-surface hover:bg-secondary cursor-pointer"
                      >
                        <Download className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={working}
                        aria-label={`Hapus ${b.label}`}
                        onClick={() => void handleDelete(b)}
                        className="w-10 h-[38px] flex items-center justify-center rounded-lg border border-outline-strong text-error hover:bg-error-container cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
