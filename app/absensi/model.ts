export type Role = "HR/Admin" | "Atasan" | "Karyawan";
export type Staff = {
  id: number;
  name: string;
  unit: number;
  shift: number;
  team: number;
  group: string;
};
export type Entry = {
  day: string;
  start: number;
  end: number;
  clockIn: number | null;
  clockOut: number | null;
  locIn: string;
  locOut: string;
  reasonIn?: string;
  reasonOut?: string;
  photoIn?: string;
  photoOut?: string;
};
export const units = ["UBB", "PT FJM", "PT Shohib Jaya Putra"];
export const sites = ["Gedung Operasi UBB", "Area Boiler", "Area Turbin"];
export const shifts = [
  { name: "Normal Day", start: 480, end: 1020 },
  { name: "Pagi", start: 420, end: 900 },
  { name: "Sore", start: 900, end: 1380 },
  { name: "Malam", start: 1380, end: 1860 },
];
const lateReasons = [
  "Antrean kendaraan di gerbang pabrik.",
  "Mengantar anak ke sekolah.",
  "Gangguan perjalanan menuju kantor.",
];
const earlyReasons = [
  "Jadwal pemeriksaan kesehatan.",
  "Keperluan keluarga.",
  "Penugasan di lokasi lain.",
];
const names = [
  "Alya Ramadhani",
  "Rizky Pratama",
  "Nadia Putri",
  "Bima Saputra",
  "Citra Lestari",
  "Fajar Nugroho",
  "Dewi Anggraini",
  "Raka Wijaya",
  "Nabila Azzahra",
  "Arif Setiawan",
  "Siti Maharani",
  "Dimas Santoso",
  "Amelia Safitri",
  "Yusuf Hidayat",
  "Salma Aulia",
  "Andi Firmansyah",
  "Tania Widjaja",
  "Ilham Fauzan",
  "Laras Kusuma",
  "Dion Wicaksono",
  "Nina Andriani",
  "Bagas Putra",
  "Intan Ayuningtyas",
  "Reza Aditya",
  "Maya Permata",
  "Reno Wirawan",
  "Anisa Rahma",
  "Farhan Hakim",
  "Desi Wulandari",
  "Iqbal Ramadhan",
  "Ayu Widyasari",
  "Tegar Prakoso",
  "Mira Damayanti",
  "Galih Pranata",
  "Tasya Amalia",
  "Kevin Kurnia",
  "Salsa Kirana",
  "Wahyu Utomo",
  "Sinta Raharjo",
  "Arya Wisesa",
  "Rani Astuti",
  "Daffa Anugrah",
  "Rosa Maharani",
  "Alif Ananta",
  "Lina Paramita",
  "Gilang Nugraha",
  "Dina Kartika",
  "Hadi Surya",
];
export const staff: Staff[] = names.map((name, i) => ({
  id: i + 1,
  name,
  unit: i < 24 ? 0 : i < 40 ? 1 : 2,
  shift: i % 11 === 9 ? 3 : i % 5 === 2 ? 1 : i % 6 === 5 ? 2 : 0,
  team: i % 3 === 0 || i % 4 === 0 ? 1 : 2,
  group: ["Operasional", "Pemeliharaan", "Administrasi", "Teknik"][i % 4],
}));
export const me = staff[staff.length - 1];
export const dayInJakarta = (date = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(date);
export const dayOffset = (day: string, n: number) =>
  new Date(Date.parse(day + "T12:00:00Z") + 86400000 * n)
    .toISOString()
    .slice(0, 10);
export const dateText = (
  day: string,
  options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "long",
    year: "numeric",
  },
) =>
  new Intl.DateTimeFormat("id-ID", { ...options, timeZone: "UTC" }).format(
    new Date(day + "T12:00:00Z"),
  );
export function timeText(min: number | null) {
  if (min === null) return "—";
  const t = ((min % 1440) + 1440) % 1440;
  return [Math.floor(t / 60), t % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(".");
}
export function sample(p: Staff, day: string, today: string): Entry {
  const { start, end } = shifts[p.shift],
    current = day === today;
  const seed =
    (p.id * 31 + Math.floor(Date.parse(day + "T12:00:00Z") / 86400000) * 7) %
    61;
  const weekend = [0, 6].includes(new Date(day + "T12:00:00Z").getUTCDay());
  const absent = current
    ? p.id === me.id || p.id % 10 === 0
    : seed % 11 === 0 || (weekend && seed % 3 === 0);
  const late = current ? p.id % 6 === 2 : seed % 5 === 1;
  const clockIn = absent
    ? null
    : start + (late ? 8 + (seed % 20) : -1 - (seed % 13));
  const missingOut = !current && seed % 27 === 0;
  const done = current ? p.id % 4 === 3 : !missingOut;
  const clockOut =
    absent || !done
      ? null
      : end +
        ((current ? p.id % 8 === 3 : seed % 8 === 3)
          ? -10 - (seed % 23)
          : seed % 15);
  return {
    day,
    start,
    end,
    clockIn,
    clockOut,
    reasonIn:
      clockIn !== null && clockIn > start
        ? lateReasons[seed % lateReasons.length]
        : undefined,
    reasonOut:
      clockOut !== null && clockOut < end
        ? earlyReasons[seed % earlyReasons.length]
        : undefined,
    locIn: clockIn === null ? "" : sites[p.id % 3],
    locOut: clockOut === null ? "" : sites[p.id % 3],
  };
}
export function timing(r: Entry, tolerance = 5) {
  return {
    late:
      r.clockIn !== null && r.clockIn > r.start + tolerance
        ? r.clockIn - r.start
        : 0,
    early: r.clockOut !== null && r.clockOut < r.end ? r.end - r.clockOut : 0,
  };
}
export const status = (r: Entry, today: string) =>
  r.clockIn === null
    ? "Belum absen"
    : r.clockOut !== null
      ? "Sudah pulang"
      : r.day === today
        ? "Di tempat kerja"
        : "Perlu diperiksa";
export function minutesNow(day: string, instant = Date.now()) {
  return Math.floor((instant - Date.parse(day + "T00:00:00+07:00")) / 60000);
}
export function csvDownload(lines: (string | number)[][], filename: string) {
  const csv = lines
    .map((row) =>
      row
        .map((cell) => '"' + String(cell).replaceAll('"', '""') + '"')
        .join(","),
    )
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
