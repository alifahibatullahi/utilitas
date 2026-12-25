'use client';

import { useCallback, useEffect, useState } from 'react';
import type { RecentEntry, RecordKind } from './types';
import { fetchRecent, fetchSheetPhotos } from './types';
import SheetPagination from './SheetPagination';
import { useEquipmentCatalog } from './EquipmentFilter';
import SheetFilterBar, { useSheetRecords } from './SheetFilterBar';
import { C, RecordCards, RecordTable, type RecordColumn, type RowActions } from './RecordColumns';
import RecordPhotoModal, { photoTargetOf, type PhotoRecordTarget } from './RecordPhotoModal';

const PAGE_SIZE = 20;

interface RecordBrowserProps {
    reloadKey: number;
    onSelect: (key: string) => void;
    onMeta?: (fetchedAt: string) => void;
}

/**
 * Tampilan awal viewer: satu daftar record critical + maintenance (terbaru dulu),
 * berbentuk tabel berkolom mengikuti kolom spreadsheet — tabel di layar lebar,
 * kartu di HP. Tiap baris punya tombol Foto (upload/lihat foto record itu) dan
 * Detail (buka halaman item). Filter jenis + pencarian bebas di atas daftar.
 */
export default function RecordBrowser({ reloadKey, onSelect, onMeta }: RecordBrowserProps) {
    const { data, loading, error, params, setPage, filterProps, filtered, startRef } = useSheetRecords(fetchRecent, PAGE_SIZE, reloadKey);
    const catalog = useEquipmentCatalog();
    const { kind } = params;
    const recent = data?.items ?? [];
    const pagination = { data, onPage: setPage, loadingPage: loading ? params.page : undefined };
    const [photoCounts, setPhotoCounts] = useState<Record<string, number>>({});
    const [openRecord, setOpenRecord] = useState<PhotoRecordTarget | null>(null);

    useEffect(() => {
        if (data) onMeta?.(data.fetchedAt);
    }, [data, onMeta]);

    // Hitungan foto hanya untuk baris yang sedang tampil (≤ PAGE_SIZE uid),
    // bukan seluruh sheet — satu query per halaman.
    useEffect(() => {
        if (!data) return;
        const uids = data.items.map(e => e.uid);
        let cancelled = false;
        fetchSheetPhotos(uids)
            .then(photos => {
                if (cancelled) return;
                const counts: Record<string, number> = {};
                for (const p of photos) counts[p.row_uid] = (counts[p.row_uid] ?? 0) + 1;
                setPhotoCounts(counts);
            })
            .catch(() => { /* tombol foto tetap tampil dengan hitungan 0 */ });
        return () => { cancelled = true; };
    }, [data]);

    const handleCountChange = useCallback((uid: string, count: number) => {
        setPhotoCounts(prev => ({ ...prev, [uid]: count }));
    }, []);

    const openPhotoFor = useCallback((entry: RecentEntry) => setOpenRecord(photoTargetOf(entry)), []);

    const rowActionsFor = useCallback((e: RecentEntry): RowActions => ({
        photoCount: photoCounts[e.uid] ?? 0,
        onOpenPhoto: () => openPhotoFor(e),
        onSelect: () => onSelect(e.itemKey),
    }), [photoCounts, openPhotoFor, onSelect]);

    const cols = columnsFor(kind);

    return (
        <div ref={startRef} className="space-y-3">
            <SheetFilterBar {...filterProps} catalog={catalog} />

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 font-medium">{error}</div>
            )}

            {loading && recent.length === 0 ? (
                <div className="py-12 text-center text-sm text-neutral-400 font-medium">Memuat…</div>
            ) : recent.length === 0 ? (
                <div className="py-12 text-center text-sm text-neutral-400 font-medium">
                    {filtered ? 'Tidak ada data yang sesuai dengan filter atau pencarian.' : 'Belum ada aktivitas.'}
                </div>
            ) : (
                <div className={`transition-opacity ${loading ? 'opacity-50' : ''}`}>
                    <RecordTable entries={recent} cols={cols} rowActionsFor={rowActionsFor} />
                    <RecordCards entries={recent} rowActionsFor={rowActionsFor} />
                </div>
            )}

            <SheetPagination {...pagination} />

            {openRecord && (
                <RecordPhotoModal
                    key={openRecord.uid || `${openRecord.kind}:${openRecord.rowIndex}`}
                    record={openRecord}
                    onClose={() => setOpenRecord(null)}
                    onCountChange={handleCountChange}
                />
            )}
        </div>
    );
}

/** Kolom "Jenis" ikut tampil di mode terfilter juga: nilainya memang seragam, tapi
 *  warnanya yang menandai daftar ini isinya apa saat filter tidak terlihat di layar. */
function columnsFor(kind: RecordKind): RecordColumn[] {
    if (kind === 'critical') return [C.jenis, C.tanggal, C.item, C.uraian, C.notifikasi, C.scope, C.status, C.tanggalOk, C.aksi];
    if (kind === 'maintenance') return [C.jenis, C.tanggal, C.shift, C.item, C.uraian, C.notifikasi, C.scope, C.status, C.aksi];
    return [C.jenis, C.tanggalPlusShift, C.item, C.uraian, C.notifikasi, C.scope, C.statusPlusOk, C.aksi];
}
