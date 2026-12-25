'use client';

import { useEffect, useState } from 'react';
import { kindActiveClass } from './SheetBadges';
import type { RecordKind, RecordQuery } from './types';

interface SheetFilterBarProps {
    q: string;
    onQChange: (v: string) => void;
    kind: RecordKind;
    onKindChange: (v: RecordKind) => void;
    placeholder?: string;
}

/** Pencarian dan paginasi daftar utama maupun riwayat. Perubahan filter selalu
 *  meminta halaman pertama, tanpa mengirim permintaan untuk nomor halaman lama. */
export function useSheetRecords<T>(
    fetchPage: (query: RecordQuery) => Promise<T>,
    pageSize: number,
    reloadKey: number,
) {
    const [input, setInput] = useState('');
    const [params, setParams] = useState<{ kind: RecordKind; q: string; page: number }>({
        kind: 'all', q: '', page: 1,
    });
    const q = input.trim();

    useEffect(() => {
        if (q === params.q) return;
        const timer = setTimeout(() => {
            setParams(prev => ({ ...prev, q, page: 1 }));
        }, q ? 400 : 0);
        return () => clearTimeout(timer);
    }, [q, params.q]);

    function onKindChange(kind: RecordKind) {
        if (kind !== params.kind || q !== params.q) setParams({ kind, q, page: 1 });
    }

    // Selama permintaan baru berjalan, pertahankan isi terakhir agar tabel tidak melompat.
    const [result, setResult] = useState<{ params: typeof params; reloadKey: number; data?: T; error?: string }>();
    const loading = result?.params !== params || result.reloadKey !== reloadKey;

    useEffect(() => {
        let cancelled = false;
        fetchPage({ ...params, pageSize, bust: reloadKey || undefined })
            .then(data => {
                if (!cancelled) setResult({ params, reloadKey, data });
            })
            .catch(err => {
                if (cancelled) return;
                const error = err instanceof Error ? err.message : 'Gagal memuat';
                setResult(prev => ({ params, reloadKey, data: prev?.data, error }));
            });
        return () => { cancelled = true; };
    }, [fetchPage, params, pageSize, reloadKey]);

    return {
        data: result?.data,
        loading,
        error: loading ? undefined : result.error,
        params,
        setPage: (page: number) => setParams(prev => ({ ...prev, page })),
        filterProps: { q: input, onQChange: setInput, kind: params.kind, onKindChange },
    };
}

export default function SheetFilterBar({
    q, onQChange, kind, onKindChange, placeholder = 'Cari item / kode / uraian / notifikasi…',
}: SheetFilterBarProps) {
    return (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative flex-1">
                <span aria-hidden="true" className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none" style={{ fontSize: 18 }}>search</span>
                <input
                    type="search"
                    aria-label={placeholder}
                    value={q}
                    onChange={e => onQChange(e.target.value)}
                    placeholder={placeholder}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-neutral-300 bg-white text-sm text-neutral-800 placeholder-neutral-400 outline-none focus:ring-2 focus:ring-neutral-400/40 focus:border-neutral-400 transition-all"
                />
            </div>
            <div role="group" aria-label="Jenis riwayat" className="flex rounded-xl border border-neutral-300 bg-white overflow-hidden shrink-0">
                {([
                    { id: 'all', label: 'Semua' },
                    { id: 'critical', label: 'Critical' },
                    { id: 'maintenance', label: 'Maintenance' },
                ] as const).map(k => (
                    <button
                        key={k.id}
                        type="button"
                        aria-pressed={kind === k.id}
                        onClick={() => onKindChange(k.id)}
                        className={`flex-1 sm:flex-none px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                            kind !== k.id
                                ? 'text-neutral-500 hover:bg-neutral-50'
                                : k.id === 'all' ? 'bg-neutral-800 text-white' : kindActiveClass(k.id)
                        }`}
                    >
                        {k.label}
                    </button>
                ))}
            </div>
        </div>
    );
}

export function SheetPagination({ page, total, pageSize, onPage, disabled }: {
    page: number; total: number; pageSize: number; onPage: (p: number) => void; disabled?: boolean;
}) {
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    if (totalPages <= 1) return null;
    return (
        <div className="flex items-center justify-between pt-1">
            <p className="text-[11px] font-semibold text-neutral-400">
                {total} data · hal {page}/{totalPages}
            </p>
            <div className="flex gap-1">
                <button
                    onClick={() => onPage(page - 1)}
                    disabled={disabled || page <= 1}
                    className="w-8 h-8 rounded-lg border border-neutral-300 bg-white text-neutral-500 hover:bg-neutral-50 disabled:opacity-40 flex items-center justify-center cursor-pointer disabled:cursor-default"
                    aria-label="Sebelumnya"
                >
                    <span className="material-symbols-outlined" style={{ fontSize: 18 }}>chevron_left</span>
                </button>
                <button
                    onClick={() => onPage(page + 1)}
                    disabled={disabled || page >= totalPages}
                    className="w-8 h-8 rounded-lg border border-neutral-300 bg-white text-neutral-500 hover:bg-neutral-50 disabled:opacity-40 flex items-center justify-center cursor-pointer disabled:cursor-default"
                    aria-label="Berikutnya"
                >
                    <span className="material-symbols-outlined" style={{ fontSize: 18 }}>chevron_right</span>
                </button>
            </div>
        </div>
    );
}
