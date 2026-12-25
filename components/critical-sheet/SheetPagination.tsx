import { Fragment, useRef } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
    data?: { page: number; pageSize: number; total: number };
    label?: string;
    onPage: (page: number) => void;
    loadingPage?: number;
}

const count = new Intl.NumberFormat('id-ID');
const button = 'inline-flex items-center justify-center h-11 rounded-lg text-sm font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600';
const arrow = `${button} shrink-0 min-w-11 gap-1 border border-neutral-300 bg-white text-neutral-700 enabled:hover:bg-neutral-100 disabled:cursor-default disabled:text-neutral-400 disabled:bg-neutral-100 disabled:border-neutral-200 @[780px]:px-3`;

/** Ikuti halaman data yang benar-benar tampil saat permintaan berikutnya masih berjalan. */
export default function SheetPagination({ data, label = 'Navigasi halaman', onPage, loadingPage }: PaginationProps) {
    const dialog = useRef<HTMLDialogElement>(null);
    if (!data || data.total <= data.pageSize) return null;
    const { page, total, pageSize } = data;
    const loading = loadingPage !== undefined;
    const last = Math.ceil(total / pageSize);
    const from = (page - 1) * pageSize + 1;
    const to = Math.min(total, page * pageSize);

    // Tiga halaman berurutan di sekitar halaman aktif, ditambah pintasan awal dan akhir.
    const start = Math.max(1, Math.min(page - 1, last - 2));
    const pages = last <= 5
        ? Array.from({ length: last }, (_, i) => i + 1)
        : [...new Set([1, start, start + 1, start + 2, last])];

    return (
        <nav aria-label={label} aria-busy={loading} className="@container tabular-nums">
            <div className="flex flex-col gap-2 @[600px]:flex-row @[600px]:items-center @[600px]:justify-between">
                <div aria-live="polite" aria-atomic="true"
                    className="flex flex-wrap items-center justify-between gap-x-2 px-0.5 @[600px]:items-start @[600px]:flex-col">
                    <button type="button" aria-haspopup="dialog" title="Pilih nomor halaman"
                        disabled={loading} onClick={() => dialog.current?.showModal()}
                        className="inline-flex items-center gap-1 py-1 text-sm font-bold text-blue-700 enabled:hover:underline rounded focus-visible:outline-blue-600 cursor-pointer disabled:cursor-default">
                        Halaman {page} dari {last}
                        <ChevronDown aria-hidden="true" size={16} />
                    </button>
                    <span className="text-xs font-medium text-neutral-600">
                        {loading ? `Memuat halaman ${loadingPage}…` : `${count.format(from)}–${count.format(to)} dari ${count.format(total)} data`}
                    </span>
                </div>
                <div className="flex items-center justify-center gap-0.5 @[360px]:gap-1 @[600px]:gap-1.5">
                    <button type="button" aria-label="Sebelumnya" disabled={loading || page === 1}
                        onClick={() => onPage(page - 1)} className={arrow}>
                        <ChevronLeft size={19} aria-hidden="true" />
                        <span className="hidden @[780px]:inline">Sebelumnya</span>
                    </button>
                    {pages.map((n, i) => (
                        <Fragment key={n}>
                            {i > 0 && n - pages[i - 1] > 1 && (
                                <span aria-hidden="true" className="text-neutral-500 text-sm">…</span>
                            )}
                            <button type="button" aria-label={`Halaman ${n}`} aria-current={n === page ? 'page' : undefined}
                                disabled={loading || n === page} onClick={() => onPage(n)}
                                className={`${button} min-w-0 w-11 disabled:cursor-default @max-[360px]:text-xs ${n === page
                                    ? 'bg-blue-600 text-white'
                                    : 'text-neutral-700 enabled:hover:text-blue-800 enabled:hover:bg-blue-50'}`}>
                                {n}
                            </button>
                        </Fragment>
                    ))}
                    <button type="button" aria-label="Berikutnya" disabled={loading || page === last}
                        onClick={() => onPage(page + 1)} className={arrow}>
                        <span className="hidden @[780px]:inline">Berikutnya</span>
                        <ChevronRight size={19} aria-hidden="true" />
                    </button>
                </div>
            </div>
            <dialog ref={dialog} aria-label="Pilih halaman" className="m-auto w-80 rounded-2xl bg-white text-neutral-800 shadow-xl backdrop:bg-black/40"
                onClose={e => e.currentTarget.querySelector('form')?.reset()}
                onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
                <form className="p-5 space-y-4" onSubmit={e => {
                    e.preventDefault();
                    const target = Number(new FormData(e.currentTarget).get('page'));
                    dialog.current?.close();
                    if (!loading && target !== page) onPage(target);
                }}>
                    <label className="block text-base font-bold">
                        Ke halaman <span className="text-sm font-normal text-neutral-600">(1–{last})</span>
                        <input type="number" inputMode="numeric" required min={1} max={last} name="page"
                            className="mt-2 w-full h-12 border border-neutral-300 rounded-xl px-3 font-medium focus:outline-blue-600" />
                    </label>
                    <div className="flex gap-2">
                        <button type="button" className={`${button} flex-1 border border-neutral-300 hover:bg-neutral-50`}
                            onClick={() => dialog.current?.close()}>Batal</button>
                        <button type="submit" disabled={loading} className={`${button} flex-1 bg-blue-600 text-white hover:bg-blue-700`}>Buka</button>
                    </div>
                </form>
            </dialog>
        </nav>
    );
}
