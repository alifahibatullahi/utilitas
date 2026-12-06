import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/whatsapp';
import { readCoalNotes } from '@/lib/google-sheets';
import { coalSyncWindow, planCoalSync } from '@/lib/coal-sheet-daily';
import type { CoalArrivalRow } from '@/lib/supabase/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(req: NextRequest) {
    if (!process.env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    try {
        const window = coalSyncWindow();
        const notes = await readCoalNotes(window);
        const db = createAdminClient();
        const arrivals: CoalArrivalRow[] = [];
        for (let start = 0; ; start += 1000) {
            const { data, error } = await db.from('coal_arrivals').select('*').order('id').range(start, start + 999);
            if (error) throw error;
            arrivals.push(...data);
            if (data.length < 1000) break;
        }
        const { writes, skipped } = planCoalSync(notes, arrivals, window);
        if (writes.length) {
            const { error } = await db.from('coal_arrivals').upsert(writes, { onConflict: 'id' });
            if (error) throw error;
        }
        if (skipped.length) console.warn('[coal-sheet-sync] Periksa baris Catatan:', skipped);
        return NextResponse.json({ changed: writes.length, skipped });
    } catch (err) {
        console.error('[coal-sheet-sync] Pembacaan atau penyimpanan gagal', err instanceof Error ? err.message : 'database error');
        return NextResponse.json({ error: 'Sinkronisasi kolom H gagal' }, { status: 500 });
    }
}
