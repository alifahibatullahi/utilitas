import { createHash } from 'node:crypto';
import { COAL_AREAS, labelLetakCatatan, rankShift, URUT_SHIFT, zonaIds } from './coal-storage';
import type { ShiftKey } from './constants';
import type { CoalArrivalRow } from './supabase/types';
import { todayWIB } from './utils';

type Arrival = Omit<CoalArrivalRow, 'operator_id' | 'created_at'>;
type SheetRow = { row: number; date: string | null; shift: string; text: string };
const origin = 'Sinkron harian kolom H';
// Riwayat sebelum sinkronisasi pertama mencakup opname dan impor manual.
const firstDate = '2026-12-05';
export interface CoalSyncWindow { start: string; end: string }

export function coalSyncWindow(end = todayWIB()): CoalSyncWindow {
    const start = new Date(end + 'T00:00:00Z');
    start.setUTCDate(start.getUTCDate() - 13);
    return { start: start.toISOString().slice(0, 10), end };
}

const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const normalizeZone = (s: string) => normalize(s).replace(/closed/g, 'close').replace(/\s*[–—-]\s*/g, '-');
const zones = new Map(COAL_AREAS.flatMap(area => zonaIds(area).map(id =>
    [normalizeZone(labelLetakCatatan(id)), id] as const)));
// Sebutan lapangan yang sudah dikonfirmasi operator untuk Open Storage.
zones.set('open storage sisi darat', 'O6');
zones.set('open storage pilar 6', 'O6');
zones.set('open storage zona pilar 6', 'O6');

function uuid(key: string) {
    const hex = createHash('sha256').update('catatan:457458234:' + key).digest('hex');
    return [hex.slice(0, 8), hex.slice(8, 12), '5' + hex.slice(13, 16),
        'a' + hex.slice(17, 20), hex.slice(20, 32)].join('-');
}

function fields(text: string) {
    const value = (label: string) => text.match(new RegExp('^\\s*' + label + '\\s*:\\s*([^\\r\\n]+)', 'im'))?.[1].trim() ?? '';
    const via = normalize(value('Via'));
    const method = via === 'conveyor' ? 'conveyor' : via === 'dump truck' ? 'dump_truck' : null;
    const state = normalize(value('Status')).replace(/["\s]+$/, '');
    const finished = ['selesai', 'finish'].includes(state);
    const amount = (finished && value('Final Draught')) || value('Tonase total') || value('Tonase');
    const number = /^(\d{1,3}(?:\.\d{3})+|\d+)(,\d+)?\s*(?:t|ton)?$/i.exec(amount);
    return {
        supplier: value('Nama'), zona: zones.get(normalizeZone(value('Letak'))),
        asal: via === 'darat' ? 'darat' : method ? 'tongkang' : null, metode_unloading: method,
        status: ['ip', 'progres', 'in progress'].includes(state) ? 'progres' : finished ? 'selesai' : null,
        total: number ? Number(number[1].replace(/\./g, '') + (number[2] ?? '').replace(',', '.')) : NaN,
    };
}

const rank = (r: { date: string; shift: string }) => rankShift(r.date, r.shift as ShiftKey);

export function planCoalSync(sheet: SheetRow[], existing: Arrival[], window: CoalSyncWindow) {
    const start = window.start > firstDate ? window.start : firstDate;
    const records = new Map(existing.map(r => [r.id, r]));
    const writes: Arrival[] = [];
    const skipped: { row: number; reason: string }[] = [];
    const blocked = new Set<string>();
    const notes = sheet.filter(r => r.date && r.date >= start && r.date <= window.end && r.text.trim()).flatMap(r =>
        r.text.replace(/[\u200B\u200C\u2060]/g, '').split(/(?=^\s*Nama\s*:)/im).filter(t => /^\s*Nama\s*:/i.test(t))
            .map(t => ({ ...fields(t), row: r.row, date: r.date!, shift: r.shift })));
    const slot = (r: typeof notes[number]) => [normalize(r.supplier), r.date, r.shift].join('|');
    const counts = new Map<string, number>();
    for (const n of notes) counts.set(slot(n), (counts.get(slot(n)) ?? 0) + 1);

    // Nama atau shift yang dikoreksi bisa menghasilkan id lain untuk sel yang sama.
    // Tahan pengiriman terkait sampai asal baris jelas agar stok lama tidak berlipat.
    for (const r of existing) {
        // Baris di luar jendela tetap menjadi dasar tonase, tanpa pemeriksaan sumber sheet.
        if (r.date < start || r.date > window.end) continue;
        if (!r.keterangan?.startsWith(origin) || counts.has([normalize(r.supplier), r.date, r.shift].join('|'))) continue;
        const oldRow = Number(r.keterangan.match(/H(\d+)$/)?.[1]);
        blocked.add(normalize(r.supplier));
        for (const n of notes.filter(n => n.row === oldRow || (n.date === r.date && n.shift === r.shift)))
            blocked.add(normalize(n.supplier));
        skipped.push({ row: oldRow, reason: 'sumber kedatangan yang sudah diimpor dipindah atau dihapus' });
    }

    for (const n of notes.sort((a, b) => rank(a) - rank(b))) {
        const name = normalize(n.supplier);
        const skip = (reason: string) => { skipped.push({ row: n.row, reason }); blocked.add(name); };
        if (blocked.has(name)) { skip('periksa catatan sebelumnya'); continue; }
        if (!Object.hasOwn(URUT_SHIFT, n.shift) || !n.zona || !n.status || !n.asal || !name
            || !Number.isFinite(n.total) || counts.get(slot(n)) !== 1) {
            skip('format, zona, atau identitas pengiriman ambigu'); continue;
        }
        const named = [...records.values()].filter(r => normalize(r.supplier) === name);
        const prior = named.filter(r => r.asal === n.asal && rank(r) < rank(n)).sort((a, b) => rank(a) - rank(b));
        const lastFinish = prior.findLastIndex(r => r.status === 'selesai');
        const shipment = prior.slice(lastFinish + 1);
        const baseline = shipment.reduce((sum, r) => sum + Number(r.ton), 0);
        const same = named.filter(r => rank(r) === rank(n));
        const shiftTotal = same.reduce((sum, r) => sum + Number(r.ton), 0);
        const batchIds = new Set(same.map(r => r.batch_id));
        const batchBaseline = prior.filter(r => batchIds.has(r.batch_id)).reduce((sum, r) => sum + Number(r.ton), 0);
        const sameLocation = same.every(r => r.zona === n.zona && r.asal === n.asal);
        // Blok dari menu dapat memuat kumulatif satu batch, khusus di zona itu.
        const matchesFields = sameLocation && same.every(r =>
            r.status === n.status && r.metode_unloading === n.metode_unloading);
        const nativeBatch = same.length > 0 && same.every(r => !r.keterangan?.startsWith(origin));
        if (nativeBatch && matchesFields && Math.abs(batchBaseline + shiftTotal - n.total) < 0.0005) continue;

        const delta = Math.round((n.total - baseline) * 1000) / 1000;
        if (same.length > 1) {
            if (!matchesFields || Math.abs(shiftTotal - delta) >= 0.0005) {
                skip('lebih dari satu entri storage cocok; koreksi per entri tidak dapat ditentukan');
            }
            continue;
        }
        if (delta < 0) { skip('total kumulatif di bawah shift sebelumnya'); continue; }
        const current = same[0];
        if (current && matchesFields && Number(current.ton) === delta) continue;
        if (!current && !shipment.length && n.status === 'selesai' && lastFinish >= 0) {
            skip('periksa identitas pengiriman yang sudah selesai'); continue;
        }

        // Kolom H menentukan isi baris yang cocok. Pertahankan id transaksi; saat
        // lokasinya dikoreksi, hubungkan ke tumpukan di zona tujuan.
        const id = current?.id ?? uuid(n.supplier.toUpperCase() + '|' + n.date + '|' + n.shift);
        let lot = current && sameLocation ? current : shipment.find(r => r.zona === n.zona);
        if (!lot) {
            // Baris awal yang hilang bisa sudah mempunyai lanjutan di zona ini.
            // Pakai batch yang tanggal masuknya mencakup shift yang dipulihkan.
            const later = named.filter(r => r.asal === n.asal && r.zona === n.zona
                && rank(r) > rank(n) && r.tanggal_masuk <= n.date);
            if (new Set(later.map(r => r.batch_id)).size > 1) {
                skip('beberapa tumpukan tujuan cocok'); continue;
            }
            lot = later[0];
        }
        const originalNote = current?.keterangan && !current.keterangan.startsWith(origin) ? current.keterangan : '';
        const next: Arrival = {
            id, supplier: n.supplier, date: n.date, shift: n.shift, zona: n.zona, status: n.status,
            asal: n.asal, metode_unloading: n.metode_unloading, ton: delta,
            batch_id: lot?.batch_id ?? uuid(id + '|' + n.zona),
            tanggal_masuk: lot?.tanggal_masuk ?? n.date,
            keterangan: current?.keterangan?.startsWith(origin) ? current.keterangan
                : [origin, originalNote, 'H' + n.row].filter(Boolean).join(' · '),
        };
        writes.push(next);
        records.set(id, next);
    }
    return { writes: writes.filter(r => !blocked.has(normalize(r.supplier))), skipped };
}
