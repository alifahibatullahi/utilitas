'use client';

import { useEffect, useRef, useState } from 'react';
import type { SheetFilters } from '@/lib/critical-sheet-filters';
import EquipmentFilter, { type EquipmentCatalog } from './EquipmentFilter';
import RecordFilterDialog, { filterLabels, withoutFilter } from './RecordFilterDialog';
import { kindActiveClass } from './SheetBadges';
import type { RecordKind, RecordQuery } from './types';

interface SheetFilterBarProps {
    q: string;
    onQChange: (v: string) => void;
    kind: RecordKind;
    onKindChange: (v: RecordKind) => void;
    filters: SheetFilters;
    onFiltersChange: (next: SheetFilters) => void;
    placeholder?: string;
    catalog?: EquipmentCatalog;
}

/** Pencarian dan paginasi daftar utama maupun riwayat. Perubahan filter selalu
 *  meminta halaman pertama, tanpa mengirim permintaan untuk nomor halaman lama. */
export function useSheetRecords<T>(
    fetchPage: (query: RecordQuery) => Promise<T>,
    pageSize: number,
    reloadKey: number,
) {
    const [input, setInput] = useState('');
    const startRef = useRef<HTMLDivElement>(null);
    const [params, setParams] = useState<{ kind: RecordKind; q: string; page: number; filters: SheetFilters }>({
        kind: 'all', q: '', page: 1, filters: {},
    });
    const q = input.trim();

    function showFirstRow() {
        const start = startRef.current;
        if (start && start.getBoundingClientRect().top < 0) {
            start.scrollIntoView({ block: 'start', behavior: 'instant' });
        }
    }

    useEffect(() => {
        if (q === params.q) return;
        const timer = setTimeout(() => {
            showFirstRow();
            setParams(prev => ({ ...prev, q, page: 1 }));
        }, q ? 400 : 0);
        return () => clearTimeout(timer);
    }, [q, params.q]);

    function onKindChange(kind: RecordKind) {
        if (kind === params.kind && q === params.q) return;
        showFirstRow();
        setParams({ ...params, kind, q, page: 1 });
    }

    function onFiltersChange(filters: SheetFilters) {
        showFirstRow();
        setParams({ ...params, filters, q, page: 1 });
    }

    function setPage(page: number) {
        showFirstRow();
        setParams(prev => ({ ...prev, page }));
    }

    // Selama permintaan baru berjalan, pertahankan isi terakhir agar tabel tidak melompat.
    const [result, setResult] = useState<{ params: typeof params; reloadKey: number; data?: T; error?: string }>();
    const loading = result?.params !== params || result.reloadKey !== reloadKey;

    useEffect(() => {
        let cancelled = false;
        const { filters, ...query } = params;
        fetchPage({ ...filters, ...query, pageSize, bust: reloadKey || undefined })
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
        startRef,
        setPage,
        filtered: params.kind !== 'all' || !!params.q || filterLabels(params.filters).length > 0,
        filterProps: { q: input, onQChange: setInput, kind: params.kind, onKindChange, filters: params.filters, onFiltersChange },
    };
}

export default function SheetFilterBar({
    q, onQChange, kind, onKindChange, filters, onFiltersChange, catalog, placeholder = 'Cari item, kode, uraian, notif…',
}: SheetFilterBarProps) {
    const [open, setOpen] = useState(false);
    const active = filterLabels(filters);
    const otherFilters = withoutFilter(filters, 'equipment');
    const otherCount = active.filter(([key]) => key !== 'equipment').length;

    return (
        <div className="sticky top-0 z-20 bg-neutral-50 py-2 space-y-2">
            <div className="relative flex flex-wrap items-center gap-2">
                <div className="relative min-w-0 flex-1">
                    <span aria-hidden="true" className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none" style={{ fontSize: 18 }}>search</span>
                    <input
                        type="search"
                        aria-label={placeholder}
                        value={q}
                        onChange={e => onQChange(e.target.value)}
                        placeholder={placeholder}
                        className="w-full pl-9 pr-3 h-12 sm:h-11 text-ellipsis placeholder:text-sm rounded-xl border border-neutral-300 bg-white text-base sm:text-sm text-neutral-800 placeholder-neutral-400 outline-none focus:ring-2 focus:ring-neutral-400/40 focus:border-neutral-400 transition-all"
                    />
                </div>
                {catalog && (
                    <EquipmentFilter catalog={catalog} equipment={filters.equipment} variant={filters.variant}
                        onChange={(equipment, variant) => onFiltersChange({ ...otherFilters, equipment, variant })} />
                )}
                <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open}
                    className={`sm:order-last flex shrink-0 items-center gap-1.5 h-12 sm:h-11 border rounded-xl px-3 text-sm font-bold cursor-pointer ${otherCount
                        ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
                        : 'bg-white border-neutral-300 text-neutral-700 hover:bg-neutral-100'}`}>
                    <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 18 }}>tune</span>
                    <span className={catalog ? 'max-[380px]:sr-only' : ''}>Filter</span>
                    {otherCount > 0 && `(${otherCount})`}
                </button>
                <div role="group" aria-label="Jenis riwayat" className="flex w-full sm:w-auto h-11 rounded-xl border border-neutral-300 bg-white overflow-hidden shrink-0">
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
                            className={`flex-1 sm:flex-none px-3 text-sm sm:text-xs font-bold transition-colors cursor-pointer ${
                                kind !== k.id
                                    ? 'text-neutral-600 hover:bg-neutral-50'
                                    : k.id === 'all' ? 'bg-neutral-800 text-white' : kindActiveClass(k.id)
                            }`}
                        >
                            {k.label}
                        </button>
                    ))}
                </div>
            </div>
            {active.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                    {active.map(([key, label]) => (
                        <button type="button" key={key} aria-label={`Hapus filter ${label}`}
                            onClick={() => onFiltersChange(withoutFilter(filters, key))}
                            className="inline-flex shrink-0 items-center gap-1 px-2.5 py-2 rounded-lg text-blue-800 bg-blue-50 hover:bg-blue-100 cursor-pointer">
                            <span className="max-w-[200px] truncate">{label}</span>
                            <span aria-hidden="true" className="material-symbols-outlined" style={{ fontSize: 15 }}>close</span>
                        </button>
                    ))}
                    {active.length > 1 && (
                        <button type="button" onClick={() => onFiltersChange({})} className="shrink-0 px-2 py-2 text-neutral-600 hover:text-neutral-900 cursor-pointer">Atur ulang</button>
                    )}
                </div>
            )}
            {open && <RecordFilterDialog filters={otherFilters} onClose={() => setOpen(false)}
                onApply={next => {
                    setOpen(false);
                    onFiltersChange({ ...next, equipment: filters.equipment, variant: filters.variant });
                }} />}
        </div>
    );
}
