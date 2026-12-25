// Jalankan dengan node_modules/.bin/jiti scripts/test-critical-sheet-filters.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { readRecordFilters } from '../lib/critical-sheet-filters';
import { queryItemDetail } from '../lib/critical-sheet-db';

test('rentang laporan mencakup hari ini dan melewati batas tahun', () => {
    const today = '2026-01-02';
    for (const [period, from] of [['today', today], ['7', '2025-12-27'], ['30', '2025-12-04']]) {
        const filters = readRecordFilters(new URLSearchParams({ period }), today);
        assert.equal(filters?.from, from);
        assert.equal(filters?.to, today);
    }
});

test('tanggal khusus boleh satu hari, tetapi harus lengkap, valid, dan berurutan', () => {
    const custom = (from: string, to: string) => readRecordFilters(new URLSearchParams({ period: 'custom', from, to }));
    assert.equal(custom('2024-02-29', '2024-02-29')?.from, '2024-02-29');
    assert.equal(custom('2026-02-29', '2026-03-01'), null);
    assert.equal(custom('2026-08-22', '2026-08-21'), null);
    assert.equal(custom('2026-08-22', ''), null);
});

test('filter diterapkan ke halaman dan kedua hitungan, ringkasan tetap untuk seluruh item', async t => {
    // Gunakan klien Supabase dengan respons lokal. Tidak membutuhkan rahasia atau koneksi.
    const env = process.env;
    process.env = { ...env, NEXT_PUBLIC_SUPABASE_URL: 'https://sheet.test', SUPABASE_SERVICE_ROLE_KEY: 'test' };
    t.after(() => { process.env = env; });
    const queries: URLSearchParams[] = [];
    t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
        const query = new URL(url).searchParams;
        queries.push(query);
        if (init.method === 'HEAD') {
            const count = query.get('status') === 'not.ilike.ok' ? 12 : 0;
            return new Response(null, { headers: { 'Content-Range': '*/' + count } });
        }
        const rows = query.get('select') === 'tanggal' ? [{ tanggal: '2026-01-02' }]
            : query.get('select') === 'item,code' ? [{ item: 'Pompa', code: 'P-01.01' }] : [];
        return Response.json(rows);
    });

    const filters = readRecordFilters(new URLSearchParams({
        q: 'oli seal', scope: ' Mekanik ', status: 'open', documentation: 'with', period: '7',
    }), '2026-01-02');
    assert.ok(filters);
    const item = await queryItemDetail('POMPA|A', { ...filters, page: 2, pageSize: 50 });
    assert.equal(item?.itemName, 'Pompa');
    assert.equal(item?.pendingCount, 12);
    assert.equal(item?.lastMaintenanceDate, '2026-01-02');
    assert.equal(item?.total, 0);
    const filtered = queries.filter(q => q.has('scope'));
    assert.equal(filtered.length, 3);
    assert.equal(filtered.find(q => q.has('offset'))?.get('offset'), '50');
    for (const q of filtered) {
        assert.equal(q.get('scope'), 'ilike.%Mekanik%');
        assert.equal(q.get('or'), '(status.eq.,status.ilike.open)');
        assert.equal(q.get('uid'), 'neq.');
        assert.deepEqual(q.getAll('tanggal'), ['gte.2025-12-27', 'lte.2026-01-02']);
        assert.deepEqual(q.getAll('search'), ['ilike.%oli%', 'ilike.%seal%']);
    }
    assert.ok(queries.every(q => q.get('item_keys') === 'cs.{POMPA|A}'));
});
