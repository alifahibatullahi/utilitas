import { todayWIB } from './utils';

export interface SheetFilters {
    equipment?: string;
    variant?: string;
    status?: 'open' | 'ip' | 'ok';
    scope?: string;
    documentation?: 'with' | 'without';
    period?: 'today' | '7' | '30' | 'custom';
    from?: string;
    to?: string;
}

export interface EquipmentOption {
    name: string;
    variants: string[];
}

export interface RecordFilters extends SheetFilters {
    kind?: 'all' | 'critical' | 'maintenance';
    q?: string;
}

function validDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Kedua API memakai tanggal laporan, inklusif. Rentang yang salah ditolak sebelum query. */
export function readRecordFilters(params: URLSearchParams, today = todayWIB()): RecordFilters | null {
    const kind = params.get('kind');
    const status = params.get('status');
    const documentation = params.get('documentation');
    const period = params.get('period');
    const filters: RecordFilters = {
        kind: kind === 'critical' || kind === 'maintenance' ? kind : 'all',
        q: params.get('q')?.trim() ?? '',
    };
    if (status === 'open' || status === 'ip' || status === 'ok') filters.status = status;
    if (documentation === 'with' || documentation === 'without') filters.documentation = documentation;
    const scope = params.get('scope')?.trim();
    if (scope) filters.scope = scope;
    const equipment = params.get('equipment')?.trim().replace(/\s+/g, ' ');
    if (equipment) {
        filters.equipment = equipment;
        const variant = params.get('variant')?.trim();
        if (variant) filters.variant = variant.toUpperCase();
    }

    if (period === 'today' || period === '7' || period === '30') {
        // Hari ini ikut dihitung, jadi awal rentang 7 hari adalah hari ini dikurangi 6.
        const days = period === 'today' ? 1 : Number(period);
        const start = new Date(today);
        start.setUTCDate(start.getUTCDate() - days + 1);
        return { ...filters, period, from: start.toISOString().slice(0, 10), to: today };
    } else if (period === 'custom' || params.has('from') || params.has('to')) {
        const from = params.get('from') ?? '';
        const to = params.get('to') ?? '';
        if (!validDate(from) || !validDate(to) || from > to) return null;
        return { ...filters, period: 'custom', from, to };
    }
    return filters;
}
