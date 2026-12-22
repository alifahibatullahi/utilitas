// Jalankan dengan node_modules/.bin/jiti scripts/test-coal-storage.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@supabase/supabase-js';
import {
    daftarLoadingPerShift, hitungFifo, lotsSisa, rankShift,
    type CoalLoading, type CoalLot,
} from '../lib/coal-storage';
import { fetchDenah } from '../lib/coal-storage-query';

const tanggal = '2026-10-03';
const lama: CoalLot = { id: 'a', supplier: 'A', zona: 'C2', ton: 12, tanggal_masuk: '2026-10-01' };
const baru: CoalLot = { id: 'b', supplier: 'B', zona: 'C2', ton: 30, tanggal_masuk: '2026-10-02' };

function ambil(shift: CoalLoading['shift'], shovel: number, zona: string | null = 'C2'): CoalLoading {
    return { tanggal, shift, shovel, zona, hopper: 'A' };
}

test('FIFO memakai sisa tertua, pindah supplier dan hanya mengurangi pilar asal', () => {
    const lain = { ...lama, id: 'c', zona: 'O2' };
    const lots = [baru, lain, lama];
    const loadings = [ambil('sore', 3), ambil('malam', 2), ambil('pagi', 4), ambil('sore', 10, null)];
    const { sisa, riwayat } = hitungFifo(lots, loadings);
    assert.deepEqual(sisa, [lain, { ...baru, ton: 15 }]);
    assert.deepEqual(riwayat.map(r => r.supplier), ['B', null, 'A', 'A']);
    assert.deepEqual(riwayat[2].rincian.map(r => [r.supplier, r.ton]), [['A', 6], ['B', 6]]);
    assert.equal(riwayat[0].warna, riwayat[2].rincian[1].warna);
    assert.equal(lama.ton, 12);
    assert.equal(baru.ton, 30);
});

test('loading sebelum kedatangan, sesudah habis dan tanpa pilar tidak mendapat supplier', () => {
    const lot = { ...lama, tanggal_masuk: tanggal };
    const { sisa, riwayat } = hitungFifo([lot], [
        { ...ambil('sore', 99), tanggal: '2026-10-02' },
        ambil('malam', 99, null), ambil('pagi', 4), ambil('sore', 6),
    ]);
    assert.deepEqual(sisa, []);
    assert.deepEqual(riwayat.map(r => r.supplier), [null, 'A', null, null]);
});

test('tanggal sama mengikuti shift kedatangan, beberapa pilar tetap satu baris per shift', () => {
    const lots = [
        { ...baru, tanggal_masuk: tanggal, minRank: rankShift(tanggal, 'pagi') },
        { ...lama, tanggal_masuk: tanggal, minRank: rankShift(tanggal, 'malam') },
        { ...baru, zona: 'O2', id: 'c' },
    ];
    const shifts = daftarLoadingPerShift(lots, [ambil('sore', 4), ambil('sore', 4, 'O2')]);
    assert.equal(shifts.length, 1);
    assert.equal(shifts[0].shovel, 8);
    assert.deepEqual(shifts[0].pilar.map(p => p.supplier), ['A', 'B']);
});

test('pecahan shovel tidak meninggalkan tumpukan semu', () => {
    assert.deepEqual(lotsSisa([{ ...lama, ton: 0.9 }], [ambil('malam', 0.3)]), []);
});

// Pakai klien asli dengan respons lokal, tanpa membaca atau menulis data operator.
async function denah(tabel: Record<string, object[]>) {
    const supabase = createClient('https://storage.test', 'test', {
        global: { fetch: async url => {
            const { pathname, searchParams } = new URL(String(url));
            const rows = tabel[pathname.split('/').pop()!] ?? [];
            const awal = Number(searchParams.get('offset'));
            const jumlah = Number(searchParams.get('limit') ?? 1000);
            return Response.json(rows.slice(awal, awal + jumlah));
        } },
    });
    const { lots, loadings } = await fetchDenah(supabase);
    return hitungFifo(lots, loadings);
}

const masuk = { ...lama, batch_id: 'a', date: tanggal, shift: 'malam', status: 'progres' };
const loading = { ...ambil('pagi', 6), date: tanggal };
const opname = { ...lama, lot_id: 'a', sejak_tanggal: tanggal, sejak_shift: 'pagi', ton_dasar: 9 };

test('loading berlebih tidak memakan lanjutan batch yang belum datang', async () => {
    const { sisa, riwayat } = await denah({
        coal_arrivals: [masuk, { ...masuk, shift: 'sore', ton: 24, status: 'selesai' }],
        coal_loadings: [loading],
    });
    assert.equal(riwayat[0].rincian[0].ton, 12);
    assert.equal(riwayat[0].tanpaStok, 6);
    assert.equal(sisa.length, 1);
    assert.equal(sisa[0].ton, 24);
    assert.equal(sisa[0].adaPengirimanBerjalan, false);
});

test('opname dan hapus tidak mengalihkan loading terdahulu ke tumpukan berikutnya', async () => {
    for (const dihapus of [false, true]) {
        const { sisa, riwayat } = await denah({
            coal_arrivals: [masuk, { ...masuk, ...baru, batch_id: 'b' }],
            coal_lot_koreksi: [{ ...opname, dihapus }],
            coal_loadings: [{ ...loading, shovel: 2 }, { ...loading, shift: 'sore', shovel: 1 }],
        });
        assert.equal(riwayat[1].supplier, 'A');
        assert.equal(riwayat[1].berlaku, false);
        assert.equal(riwayat[0].supplier, dihapus ? 'B' : 'A');
        assert.deepEqual(sisa.map(l => l.ton), dihapus ? [27] : [6, 30]);
    }
});

test('lanjutan sesudah opname menambah satu tumpukan, total shift tidak dihitung ganda', async () => {
    const { sisa, riwayat } = await denah({
        coal_arrivals: [masuk, { ...masuk, shift: 'sore', ton: 15 }],
        coal_lot_koreksi: [opname],
        coal_loadings: [loading, { ...loading, shift: 'sore', shovel: 2 }],
        shift_esp_handling: [{ loading: '6', shift_reports: { date: tanggal, shift: 'pagi' } }],
    });
    assert.equal(riwayat.length, 2);
    assert.deepEqual(sisa.map(l => l.ton), [18]);
});

test('loading setelah batas 1.000 baris tetap menghabiskan stok', async () => {
    const { sisa, riwayat } = await denah({
        coal_arrivals: [masuk],
        coal_loadings: [...Array(1000).fill({ ...loading, zona: 'O1' }), loading],
    });
    assert.equal(riwayat.length, 1001);
    assert.deepEqual(sisa, []);
});

test('opname manual hanya berkurang mulai shift sesudahnya dan koreksi terakhir yang berlaku', async () => {
    const { sisa, riwayat } = await denah({
        coal_lot_koreksi: [opname, { ...opname, ton_dasar: 15 }],
        coal_loadings: [loading, { ...loading, shift: 'sore', shovel: 2 }],
    });
    assert.equal(riwayat[1].berlaku, false);
    assert.equal(riwayat[1].supplier, null);
    assert.equal(riwayat[0].supplier, 'A');
    assert.deepEqual(sisa.map(l => l.ton), [9]);
});
