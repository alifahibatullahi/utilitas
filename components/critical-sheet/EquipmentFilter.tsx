'use client';

import { useEffect, useId, useRef, useState } from 'react';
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

export default function EquipmentFilter({ catalog, equipment, variant, onChange }: EquipmentFilterProps) {
    const { options, error, reload } = catalog;
    const id = useId();
    const root = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [name, setName] = useState(equipment);
    const [token, setToken] = useState(variant);
    const terms = query.toLowerCase().trim().split(/\s+/);
    const matches = open ? options?.filter(o => terms.every(t => o.name.toLowerCase().includes(t))) : undefined;
    const selected = options?.find(o => o.name === name);

    useEffect(() => {
        if (!open) return;
        function dismiss(event: Event) {
            if (!root.current?.contains(event.target as Node)) setOpen(false);
        }
        document.addEventListener('pointerdown', dismiss);
        document.addEventListener('focusin', dismiss);
        return () => {
            document.removeEventListener('pointerdown', dismiss);
            document.removeEventListener('focusin', dismiss);
        };
    }, [open]);

    function close() {
        setOpen(false);
        trigger.current?.focus({ preventScroll: true });
    }

    function select(next?: string) {
        if (next !== name) setToken(undefined);
        setName(next);
    }

    return (
        <div ref={root} className="shrink-0 md:relative" onKeyDown={e => {
            if (open && e.key === 'Escape') {
                e.preventDefault();
                close();
            }
        }}>
            <button ref={trigger} type="button" aria-haspopup="dialog" aria-controls={open ? id : undefined}
                aria-expanded={open} onClick={() => {
                    if (open) return close();
                    setQuery('');
                    setName(equipment);
                    setToken(variant);
                    setOpen(true);
                }}
                className={`flex items-center justify-between gap-1.5 h-12 sm:h-11 sm:min-w-40 px-3 rounded-xl border text-sm font-bold cursor-pointer ${equipment || open
                    ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
                    : 'bg-white border-neutral-300 text-neutral-700 hover:bg-neutral-100'}`}>
                Equipment
                <ChevronDown className={open ? 'rotate-180' : ''} size={16} aria-hidden="true" />
            </button>
            {open && (
                <div id={id} role="dialog" aria-label="Pilih equipment"
                    className="absolute top-14 inset-x-0 sm:top-full sm:mt-2 md:left-auto md:w-96 z-30 rounded-xl border border-neutral-200 bg-white shadow-xl p-3 text-neutral-800 text-sm font-medium">
                    <input type="search" autoFocus value={query} onChange={e => setQuery(e.target.value)}
                        onKeyDown={e => {
                            if (e.key === 'Enter' && matches?.length === 1) select(matches[0].name);
                        }}
                        placeholder="Cari nama atau kode equipment…" aria-label="Cari equipment"
                        className="w-full h-11 px-3 rounded-lg bg-white border border-neutral-300 text-base sm:text-sm font-normal outline-blue-500" />
                    <div role="group" aria-label="Daftar equipment" className="my-2 max-h-[min(32dvh,16rem)] overflow-y-auto overscroll-contain">
                        <button type="button" aria-pressed={!name} onClick={() => select()}
                            className="block w-full text-left px-2 py-3 hover:bg-neutral-50 rounded-lg cursor-pointer aria-pressed:bg-blue-50 aria-pressed:text-blue-800">
                            Semua equipment
                        </button>
                        {error ? (
                            <button type="button" className="px-2 py-3 text-blue-700 cursor-pointer" onClick={reload}>
                                Daftar gagal dimuat. Coba lagi
                            </button>
                        ) : !matches || !matches.length ? (
                            <p role="status" className="px-2 py-3 text-neutral-500">
                                {matches ? 'Equipment tidak ditemukan.' : 'Memuat daftar equipment…'}
                            </p>
                        ) : matches.map(option => (
                            <button type="button" key={option.name} aria-pressed={name === option.name}
                                onClick={() => select(option.name)}
                                className="flex items-center justify-between w-full text-left px-2 py-3 rounded-lg cursor-pointer hover:bg-neutral-50 aria-pressed:bg-blue-50 aria-pressed:text-blue-800">
                                {option.name}
                                {name === option.name && <Check className="shrink-0" size={17} aria-hidden="true" />}
                            </button>
                        ))}
                    </div>
                    <div className="flex gap-2 border-t border-neutral-200 pt-3">
                        {selected && selected.variants.length > 0 && (
                            <select aria-label="Varian equipment" value={token || ''}
                                className="h-11 flex-1 min-w-0 rounded-lg border border-neutral-300 bg-white px-2"
                                onChange={e => setToken(e.target.value || undefined)}>
                                <option value="">Semua varian</option>
                                {selected.variants.map(v => <option key={v} value={v}>Varian {v}</option>)}
                            </select>
                        )}
                        <button type="button" onClick={() => { close(); onChange(name, token); }}
                            className="flex-1 h-11 px-3 rounded-lg bg-neutral-800 hover:bg-neutral-900 text-white font-bold cursor-pointer">
                            Terapkan
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
