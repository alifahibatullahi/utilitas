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
    const amount = value('Tonase total') || value('Tonase');
    const number = /^(\d{1,3}(?:\.\d{3})+|\d+)(,\d+)?\s*(?:t|ton)?$/i.exec(amount);
    const state = normalize(value('Status')).replace(/["\s]+$/, '');
    return {
        supplier: value('Nama'), zona: zones.get(normalizeZone(value('Letak'))),
        asal: via === 'darat' ? 'darat' : method ? 'tongkang' : null, metode_unloading: method,
        status: ['ip', 'progres', 'in progress'].includes(state) ? 'progres' : ['selesai','finish'].includes(state) ? 'selesai' : null,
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
        r.text.split(/(?=^\s*Nama\s*:)/im).filter(t => /^\s*Nama\s*:/i.test(t))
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
        const history = [...records.values()].filter(r => normalize(r.supplier) === name && r.asal === n.asal);
        const prior = history.filter(r => rank(r) < rank(n)).sort((a,b) => rank(a) - rank(b));
        const lastFinish = prior.findLastIndex(r => r.status === 'selesai');
        const shipment = prior.slice(lastFinish + 1);
        const baseline = shipment.reduce((sum, r) => sum + Number(r.ton), 0);
        const delta = Math.round((n.total - baseline) * 1000) / 1000;
        const same = history.filter(r => rank(r) === rank(n));
        const id = uuid(n.supplier.toUpperCase() + '|' + n.date + '|' + n.shift);
        const owned = same.find(r => r.id === id && r.keterangan?.startsWith(origin));
        if (same.some(r => r !== owned)) {
            const shiftTotal = same.reduce((sum, r) => sum + Number(r.ton), 0);
            const batchIds = new Set(same.map(r => r.batch_id));
            const batchBaseline = prior.filter(r => batchIds.has(r.batch_id)).reduce((sum, r) => sum + Number(r.ton), 0);
            // Catatan dari menu merangkum satu batch. Catatan manual bisa merangkum
            // seluruh tongkang, termasuk kedatangan sebelum pindah zona.
            if (![baseline, batchBaseline].some(b => Math.abs(b + shiftTotal - n.total) < 0.0005)
                || same.some(r => r.zona !== n.zona)) skip('berbeda dari kedatangan yang sudah tersimpan');
            continue;
        }
        if (delta < 0 || (owned && owned.zona !== n.zona)) { skip('total menurun atau zona entri berubah'); continue; }
        if (!shipment.length && n.status === 'selesai' && lastFinish >= 0) {
            skip('periksa identitas pengiriman yang sudah selesai'); continue;
        }
        const lot = shipment.find(r => r.zona === n.zona);
        const next: Arrival = {
            id, supplier: n.supplier, date: n.date, shift: n.shift, zona: n.zona, status: n.status,
            asal: n.asal, metode_unloading: n.metode_unloading, ton: delta,
            batch_id: owned?.batch_id ?? lot?.batch_id ?? uuid(id + '|' + n.zona),
            tanggal_masuk: owned?.tanggal_masuk ?? lot?.tanggal_masuk ?? n.date,
            keterangan: origin + ' · H' + n.row,
        };
        if (!owned || owned.ton !== delta || owned.status !== n.status || owned.metode_unloading !== n.metode_unloading) {
            writes.push(next);
        }
        records.set(id, next);
    }
    return { writes: writes.filter(r => !blocked.has(normalize(r.supplier))), skipped };
}
