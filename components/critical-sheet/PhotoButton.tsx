'use client';

/**
 * Pintu masuk foto satu record — jalur upload satu-satunya (buka RecordPhotoModal).
 * Dipakai di daftar record (tabel + kartu) dan di riwayat halaman item.
 *
 * Dua keadaannya sengaja dibedakan WARNA, bukan cuma angka: operator memindai kolomnya
 * sekilas untuk tahu baris mana yang sudah ada fotonya. Biru solid = ada foto, biru muda = tambah foto.
 *  - `compact`  : padding lebih rapat untuk sel tabel.
 *  - `disabled` : barisnya tidak bisa dikenali sama sekali (jarang — biasanya cermin
 *                 sheet belum tersinkron). "Belum ada foto" BUKAN alasan menonaktifkan:
 *                 justru baris itulah yang paling sering perlu ditambahi foto.
 */
export default function PhotoButton({ count, onClick, disabled = false, compact = false }: {
    count: number;
    onClick: () => void;
    disabled?: boolean;
    compact?: boolean;
}) {
    const has = count > 0;
    return (
        <button
            onClick={onClick}
            disabled={disabled}
            className={`inline-flex items-center gap-1 font-bold whitespace-nowrap transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                compact ? 'rounded-lg px-2.5 min-h-8 text-xs' : 'rounded-xl px-4 min-h-12 text-sm'
            } ${
                has
                    ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-sm'
                    : 'border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
            }`}
            title={disabled
                ? 'Baris ini belum dikenali — tekan "Perbarui data" dulu'
                : has ? `Lihat ${count} foto record ini` : 'Tambahkan foto untuk record ini'}
        >
            {has && <span aria-hidden="true" className="material-symbols-outlined" style={{ fontSize: compact ? 15 : 18 }}>photo_camera</span>}
            {has ? 'Foto' : '+ Foto'}
            {has && (
                <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-white/25 text-[10px] leading-none">
                    {count}
                </span>
            )}
        </button>
    );
}
