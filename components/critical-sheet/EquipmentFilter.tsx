'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import type { EquipmentOption } from '@/lib/critical-sheet-filters';

// Muat bersamaan dengan daftar utama, tanpa menahan tabel atau meminta ulang tiap kali dialog dibuka.
export function useEquipmentCatalog() {
    const [options, setOptions] = useState<EquipmentOption[]>();
    const [error, setError] = useState(false);
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        fetch('/api/critical-maintenance/equipment', { signal: controller.signal })
            .then(res => {
                if (!res.ok) throw new Error();
                return res.json();
            })
            .then(setOptions)
            .catch(() => { if (!controller.signal.aborted) setError(true); });
        return () => controller.abort();
    }, [retry]);

    return {
        options,
        error,
        reload: () => { setError(false); setRetry(n => n + 1); },
    };
}

export type EquipmentCatalog = ReturnType<typeof useEquipmentCatalog>;

interface EquipmentFilterProps {
    catalog: EquipmentCatalog;
    equipment?: string;
    variant?: string;
    onChange: (equipment?: string, variant?: string) => void;
}

const field = 'mt-1.5 w-full min-w-0 rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-base sm:text-sm font-medium text-neutral-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100';

export default function EquipmentFilter({ catalog, equipment, variant, onChange }: EquipmentFilterProps) {
    const { options, error, reload } = catalog;
    const trigger = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const terms = query.toLowerCase().trim().split(/\s+/);
    const matches = options?.filter(o => terms.every(t => o.name.toLowerCase().includes(t)));
    const selected = options?.find(o => o.name === equipment);

    function close() {
        setQuery('');
        setOpen(false);
        trigger.current?.focus({ preventScroll: true });
    }

    return (
        <div onKeyDown={e => {
            if (open && e.key === 'Escape') {
                e.preventDefault();
                close();
            }
        }}>
            <span>Equipment</span>
            <button ref={trigger} type="button" aria-label={`Equipment, ${equipment || 'Semua equipment'}`}
                aria-expanded={open} onClick={() => open ? close() : setOpen(true)}
                className={`${field} flex items-center justify-between gap-2 cursor-pointer text-left`}>
                <span className="truncate">{equipment || 'Semua equipment'}</span>
                <ChevronDown className={`shrink-0 ${open ? 'rotate-180' : ''}`} size={16} aria-hidden="true" />
            </button>
            {open && (
                <div className="mt-1.5 rounded-xl border border-neutral-200 bg-neutral-50 p-2">
                    <input type="search" autoFocus value={query} onChange={e => setQuery(e.target.value)}
                        onKeyDown={e => {
                            if (e.key !== 'Enter') return;
                            e.preventDefault();
                            if (matches?.length === 1) {
                                onChange(matches[0].name);
                                close();
                            }
                        }}
                        placeholder="Cari nama atau kode equipment…" aria-label="Cari equipment"
                        className="w-full h-11 px-3 rounded-lg bg-white border border-neutral-300 text-base sm:text-sm font-normal outline-blue-500" />
                    <div role="group" aria-label="Daftar equipment" className="mt-1 max-h-44 overflow-y-auto overscroll-contain text-sm font-medium">
                        <button type="button" className="block w-full text-left px-2 py-3 hover:bg-white rounded-lg cursor-pointer"
                            onClick={() => { onChange(); close(); }}>Semua equipment</button>
                        {error ? (
                            <button type="button" className="px-2 py-3 text-blue-700 cursor-pointer" onClick={reload}>
                                Daftar gagal dimuat. Coba lagi
                            </button>
                        ) : !matches || !matches.length ? (
                            <p role="status" className="px-2 py-3 text-neutral-500">
                                {matches ? 'Equipment tidak ditemukan.' : 'Memuat daftar equipment…'}
                            </p>
                        ) : matches.map(({ name }) => (
                            <button type="button" key={name} aria-pressed={equipment === name}
                                onClick={() => { onChange(name, name === equipment ? variant : undefined); close(); }}
                                className="flex items-center justify-between w-full text-left px-2 py-3 rounded-lg cursor-pointer hover:bg-white aria-pressed:bg-blue-50 aria-pressed:text-blue-800">
                                {name}
                                {equipment === name && <Check className="shrink-0" size={17} aria-hidden="true" />}
                            </button>
                        ))}
                    </div>
                </div>
            )}
            {selected && selected.variants.length > 0 && (
                <select aria-label="Varian equipment" value={variant || ''} className={field}
                    onChange={e => onChange(equipment, e.target.value || undefined)}>
                    <option value="">Semua varian</option>
                    {selected.variants.map(v => <option key={v} value={v}>Varian {v}</option>)}
                </select>
            )}
        </div>
    );
}
