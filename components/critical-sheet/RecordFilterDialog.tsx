'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { SheetFilters } from '@/lib/critical-sheet-filters';

const STATUS = { open: 'Open', ip: 'In Progress', ok: 'Selesai' };
const PERIOD = { today: 'Hari ini', '7': '7 hari terakhir', '30': '30 hari terakhir', custom: 'Rentang tanggal' };
const DOCUMENTATION = { with: 'Ada foto atau video', without: 'Belum ada foto atau video' };
const SCOPES = ['Mekanik', 'Listrik', 'Instrumen', 'Sipil', 'Las', 'Inspeksi', 'HJP', 'SJP', 'Safety', 'Alber', 'Itsus', 'Non Logam', 'SCADA', 'PMK'];
const FIELD = 'block mt-1.5 w-full min-w-0 rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-base sm:text-sm font-medium text-neutral-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100';

function shortDate(iso: string) {
    return iso.split('-').reverse().join('/');
}

export function filterLabels(filters: SheetFilters) {
    const { status, scope, period, from, to, documentation } = filters;
    const labels: [keyof SheetFilters, string][] = [];
    if (status) labels.push(['status', STATUS[status]]);
    if (scope) labels.push(['scope', scope]);
    if (period) labels.push(['period', period === 'custom' && from && to
        ? `${shortDate(from)} – ${shortDate(to)}` : PERIOD[period]]);
    if (documentation) labels.push(['documentation', documentation === 'with' ? 'Ada foto/video' : 'Tanpa foto/video']);
    return labels;
}

export function withoutFilter(filters: SheetFilters, key: keyof SheetFilters) {
    const next = { ...filters };
    delete next[key];
    if (key === 'period') {
        delete next.from;
        delete next.to;
    }
    return next;
}

interface FilterDialogProps {
    filters: SheetFilters;
    onApply: (filters: SheetFilters) => void;
    onClose: () => void;
}

export default function RecordFilterDialog({ filters, onApply, onClose }: FilterDialogProps) {
    const dialog = useRef<HTMLDialogElement>(null);
    const scopeList = useId();
    const [draft, setDraft] = useState(filters);
    const invalidRange = !!(draft.from && draft.to && draft.from > draft.to);

    useEffect(() => {
        const modal = dialog.current!;
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        modal.showModal();
        return () => {
            modal.close();
            document.body.style.overflow = overflow;
        };
    }, []);

    return (
        <dialog
            ref={dialog}
            aria-label="Filter riwayat"
            onCancel={onClose}
            onClick={e => { if (e.target === e.currentTarget) onClose(); }}
            className="mx-auto mt-auto mb-0 sm:my-auto max-h-[98dvh] sm:max-h-[92dvh] w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-white text-neutral-800 shadow-xl backdrop:bg-black/40"
        >
            <form onSubmit={e => {
                e.preventDefault();
                if (!invalidRange) onApply({ ...draft, scope: draft.scope?.trim() || undefined });
            }}>
                <div className="flex items-center justify-between px-5 py-2 sm:py-3 border-b border-neutral-200">
                    <h3 className="text-base font-bold">Filter riwayat</h3>
                    <button type="button" onClick={onClose} aria-label="Tutup filter" className="grid place-items-center h-10 w-10 rounded-xl hover:bg-neutral-100 cursor-pointer">
                        <span className="material-symbols-outlined" aria-hidden="true">close</span>
                    </button>
                </div>
                <div className="space-y-3 sm:space-y-4 px-5 py-3 sm:py-4 text-sm font-bold">
                    <label className="block">Status
                        <select className={FIELD} value={draft.status ?? ''} onChange={e => setDraft({ ...draft, status: (e.target.value || undefined) as SheetFilters['status'] })}>
                            <option value="">Semua status</option>
                            {Object.entries(STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                    </label>
                    <label className="block">Scope
                        <input type="search" list={scopeList} value={draft.scope ?? ''} onChange={e => setDraft({ ...draft, scope: e.target.value })}
                            placeholder="Semua scope" className={FIELD} />
                        <datalist id={scopeList}>{SCOPES.map(scope => <option key={scope} value={scope} />)}</datalist>
                    </label>
                    <label className="block">Periode laporan
                        <select className={FIELD} value={draft.period ?? ''} onChange={e => setDraft({
                            ...withoutFilter(draft, 'period'), period: (e.target.value || undefined) as SheetFilters['period'],
                        })}>
                            <option value="">Semua tanggal</option>
                            {(['today', '7', '30', 'custom'] as const).map(value => <option key={value} value={value}>{PERIOD[value]}</option>)}
                        </select>
                    </label>
                    {draft.period === 'custom' && (
                        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3">
                            <label className="min-w-0">Dari
                                <input type="date" required className={FIELD} value={draft.from ?? ''} onChange={e => setDraft({ ...draft, from: e.target.value })} />
                            </label>
                            <label className="min-w-0">Sampai
                                <input type="date" required className={FIELD} value={draft.to ?? ''} onChange={e => setDraft({ ...draft, to: e.target.value })} />
                            </label>
                            {invalidRange && <p role="alert" className="col-span-full text-red-600 text-xs">Tanggal akhir harus sama atau setelah tanggal awal.</p>}
                        </div>
                    )}
                    <label className="block">Dokumentasi
                        <select className={FIELD} value={draft.documentation ?? ''} onChange={e => setDraft({
                            ...draft, documentation: (e.target.value || undefined) as SheetFilters['documentation'],
                        })}>
                            <option value="">Semua dokumentasi</option>
                            {Object.entries(DOCUMENTATION).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                    </label>
                </div>
                <div className="sticky bottom-0 flex gap-3 bg-white border-t border-neutral-200 px-5 py-3 sm:py-4 text-sm font-bold">
                    <button type="button" onClick={() => onApply({})} className="rounded-xl px-4 py-3 border border-neutral-300 hover:bg-neutral-50 cursor-pointer">Atur ulang</button>
                    <button type="submit" disabled={invalidRange} className="flex-1 rounded-xl bg-neutral-800 text-white py-3 hover:bg-neutral-900 disabled:opacity-50 cursor-pointer">Terapkan</button>
                </div>
            </form>
        </dialog>
    );
}
