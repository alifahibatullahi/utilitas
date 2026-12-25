import { unstable_cache } from 'next/cache';
import { NextResponse } from 'next/server';
import { querySheetEquipment } from '@/lib/critical-sheet-db';

// Cache hanya berisi daftar unik per equipment, terpisah dari pencarian dan pagination.
const catalog = unstable_cache(querySheetEquipment, ['critical-sheet-equipment-v1'], { revalidate: 6 * 3600 });
let pending: ReturnType<typeof catalog> | undefined;

export async function GET() {
    try {
        pending ??= catalog().finally(() => { pending = undefined; });
        return NextResponse.json(await pending, {
            headers: { 'Cache-Control': 'public, max-age=300, s-maxage=600, stale-while-revalidate=3600' },
        });
    } catch (err) {
        console.error('[critical-maintenance/equipment]', err);
        return NextResponse.json({ error: 'Gagal memuat daftar equipment' }, { status: 500 });
    }
}
