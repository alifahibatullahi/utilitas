"use client";

import { useEffect, useRef, useState } from "react";
import {
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock3,
  Download,
  ChartColumn,
  Fingerprint,
  History,
  House,
  LayoutDashboard,
  LogOut,
  MapPin,
  PanelLeftClose,
  Search,
  Settings2,
  SlidersHorizontal,
  Users,
  X,
} from "lucide-react";
import {
  csvDownload,
  dateText,
  dayOffset,
  me,
  minutesNow,
  sample,
  shifts,
  staff,
  status,
  timeText,
  timing,
  units,
  type Entry,
  type Role,
  type Staff,
} from "./model";
import { CameraAttendance } from "./CameraAttendance";
import { Modal } from "./Modal";
import "./attendance.css";

type Tab = "Ringkasan" | "Kehadiran" | "Karyawan" | "Absensi saya";
const logos = [
  ["Danantara Indonesia", "Danantara_Indonesia_(no_SW).png"],
  ["Pupuk Indonesia", "Logo_Pupuk_Indonesia__Persero_-removebg-preview.png"],
  ["Petrokimia Gresik", "logo-PG-agro-trans-small-removebg-preview.png"],
];
const options = [
  "Semua status",
  "Sudah absen masuk",
  "Di tempat kerja",
  "Sudah pulang",
  "Belum absen",
  "Terlambat masuk",
  "Pulang lebih awal",
  "Perlu diperiksa",
];
const initials = (name: string) =>
  name
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0])
    .join("");
function Avatar({ person }: { person: Staff }) {
  return person.id <= 12 ? (
    <img
      className="rh-avatar"
      src={
        "/absensi-assets/avatar-" + String(person.id).padStart(2, "0") + ".jpg"
      }
      alt=""
    />
  ) : (
    <span
      className="rh-avatar initial"
      style={{ background: ["#d8e9df", "#efe1d4", "#dce6ef"][person.id % 3] }}
    >
      {initials(person.name)}
    </span>
  );
}
function Badge({ value }: { value: string }) {
  return (
    <span
      className={
        "rh-badge " +
        ({
          "Di tempat kerja": "green",
          "Sudah pulang": "blue",
          "Perlu diperiksa": "amber",
          "Belum absen": "grey",
        }[value] || "grey")
      }
    >
      <i />
      {value}
    </span>
  );
}
function Remarks({ r, tolerance }: { r: Entry; tolerance: number }) {
  const f = timing(r, tolerance);
  return (
    <div className="rh-remarks">
      {f.late > 0 && (
        <span className="late">
          Terlambat masuk {f.late} menit
          <small className="rh-reason">
            {r.reasonIn || "Alasan belum dicatat"}
          </small>
        </span>
      )}
      {f.early > 0 && (
        <span className="early">
          Pulang lebih awal {f.early} menit
          <small className="rh-reason">
            {r.reasonOut || "Alasan belum dicatat"}
          </small>
        </span>
      )}
      {!f.late && !f.early && (r.clockIn !== null ? "Tepat waktu" : "—")}
    </div>
  );
}
function MiniBars({ values, tone }: { values: number[]; tone: string }) {
  const max = Math.max(...values, 1);
  return (
    <div className={"rh-mini " + tone} aria-hidden="true">
      {values.map((v, i) => (
        <i key={i} style={{ height: 12 + (v / max) * 88 + "%" }} />
      ))}
    </div>
  );
}
function Trend({
  days,
  series,
  period,
  onPeriod,
}: {
  days: string[];
  series: { on: number; late: number }[];
  period: number;
  onPeriod: (n: number) => void;
}) {
  const limit = Math.max(
      10,
      Math.ceil(Math.max(...series.map((s) => s.on + s.late)) / 10) * 10,
    ),
    ticks = [limit, limit * 0.75, limit * 0.5, limit * 0.25, 0];
  return (
    <section id="attendance-trend" className="rh-card rh-trend">
      <div className="rh-cardhead">
        <div>
          <h2>Tren kehadiran</h2>
          <p>Jumlah karyawan per hari</p>
        </div>
        <div className="rh-select small">
          <select
            aria-label="Periode grafik"
            value={period}
            onChange={(e) => onPeriod(+e.target.value)}
          >
            <option value={7}>7 hari</option>
            <option value={14}>14 hari</option>
          </select>
          <ChevronDown size={14} />
        </div>
      </div>
      <div className="rh-graph">
        <div className="rh-axis">
          {ticks.map((n) => (
            <span key={n}>{Math.round(n)}</span>
          ))}
        </div>
        <div className="rh-plot">
          <div className="rh-gridlines">
            {ticks.map((n) => (
              <i key={n} />
            ))}
          </div>
          <div className="rh-columns">
            {days.map((d, i) => (
              <div
                className="rh-column"
                key={d}
                title={
                  dateText(d) +
                  " · " +
                  series[i].on +
                  " tepat waktu, " +
                  series[i].late +
                  " terlambat"
                }
              >
                <div className="rh-bararea">
                  <div
                    className="rh-stack"
                    style={{
                      height:
                        ((series[i].on + series[i].late) / limit) * 100 + "%",
                    }}
                  >
                    <i
                      style={{ flex: series[i].late, background: "#b7d9a1" }}
                    />
                    <i
                      style={{
                        flex: series[i].on,
                        background:
                          i === days.length - 1 ? "#075d49" : "#39836c",
                      }}
                    />
                  </div>
                </div>
                <small>
                  {days.length < 10
                    ? dateText(d, { weekday: "short" })
                    : d.slice(8)}
                </small>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="rh-legend">
        <span>
          <i />
          Tepat waktu
        </span>
        <span>
          <i />
          Terlambat masuk
        </span>
      </div>
    </section>
  );
}
export default function Attendance({ today }: { today: string }) {
  const [role, setRole] = useState<Role>("HR/Admin"),
    [tab, setTab] = useState<Tab>("Ringkasan"),
    [day, setDay] = useState(today),
    [period, setPeriod] = useState(7);
  const [showTrend, setShowTrend] = useState(false);
  const listRef = useRef<HTMLElement>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const [employees, setEmployees] = useState(staff),
    [tol, setTol] = useState(5),
    [records, setRecords] = useState<Record<string, Entry>>({});
  const [query, setQuery] = useState(""),
    [unit, setUnit] = useState(-1),
    [filter, setFilter] = useState(options[0]),
    [page, setPage] = useState(0);
  const [dialog, setDialog] = useState<
      "role" | "settings" | "history" | "export" | null
    >(null),
    [selected, setSelected] = useState<Staff | null>(null);
  const [from, setFrom] = useState(dayOffset(today, -6)),
    [to, setTo] = useState(today),
    [msg, setMsg] = useState("");
  const start = dayOffset(today, -60);
  const scoped = employees.filter((p) => role !== "Atasan" || p.team === 1);
  const getRecord = (p: Staff, d: string) => {
    const member =
      d === today ? p : (staff.find((original) => original.id === p.id) ?? p);
    return records[p.id + "|" + d] ?? sample(member, d, today);
  };
  const previousDay = dayOffset(today, -1);
  function rowFor(p: Staff, d: string) {
    if (
      d === today &&
      p.shift === 3 &&
      minutesNow(today) < shifts[3].end - 1440
    ) {
      const night = getRecord(p, previousDay);
      if (
        night.clockIn !== null &&
        (night.clockOut === null || minutesNow(previousDay) < night.clockOut)
      )
        return { ...night, clockOut: null, locOut: "" };
    }
    return getRecord(p, d);
  }
  function rowStatus(r: Entry) {
    return r.day === previousDay &&
      day === today &&
      r.clockIn !== null &&
      r.clockOut === null
      ? "Di tempat kerja"
      : status(r, today);
  }
  const getRows = (d: string) =>
    scoped.map((person) => ({ person, entry: rowFor(person, d) }));
  const rows = getRows(day),
    isToday = day === today;
  const active = rows.filter(
    ({ entry }) =>
      entry.clockIn !== null && (isToday ? entry.clockOut === null : true),
  );
  const days = Array.from({ length: period }, (_, i) =>
    dayOffset(day, i + 1 - period),
  );
  const series = days.map((d) => {
    const entries = getRows(d).map((r) => r.entry);
    const n = entries.filter((e) => e.clockIn !== null).length,
      late = entries.filter((e) => timing(e, tol).late).length,
      early = entries.filter((e) => timing(e, tol).early).length;
    return { on: n - late, late, early };
  });
  const last = series[series.length - 1];
  const early = last.early,
    late = last.late;
  const matches = rows.filter(({ person, entry }) => {
    if (
      !person.name
        .toLocaleLowerCase("id")
        .includes(query.trim().toLocaleLowerCase("id")) ||
      (unit !== -1 && person.unit !== unit)
    )
      return false;
    if (tab === "Karyawan" || filter === options[0]) return true;
    if (filter === "Sudah absen masuk") return entry.clockIn !== null;
    if (filter === "Terlambat masuk") return timing(entry, tol).late > 0;
    if (filter === "Pulang lebih awal") return timing(entry, tol).early > 0;
    return rowStatus(entry) === filter;
  });
  const batch = tab === "Karyawan" ? 10 : 20;
  const pages = Math.ceil(matches.length / batch);
  const currentPage = Math.min(page, Math.max(0, pages - 1));
  const pageStrip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = pageStrip.current;
    const active = strip?.querySelector('[aria-current="page"]');
    if (!strip || !active) return;
    const bounds = strip.getBoundingClientRect(),
      item = active.getBoundingClientRect();
    if (item.left < bounds.left) strip.scrollLeft += item.left - bounds.left;
    if (item.right > bounds.right)
      strip.scrollLeft += item.right - bounds.right;
  }, [currentPage, pages]);
  function changePage(next: number) {
    if (next === currentPage || next < 0 || next >= pages) return;
    setPage(next);
    if (listRef.current && listRef.current.getBoundingClientRect().top < 0) {
      listRef.current.scrollIntoView({ block: "start" });
    }
  }
  const profile = {
    Karyawan: me.name,
    Atasan: "Bayu Prakoso",
    "HR/Admin": "Dian Kusuma",
  }[role];
  function navigate(t: Tab) {
    setTab(t);
    setShowTrend(false);
    setQuery("");
    setUnit(-1);
    setFilter(options[0]);
    setPage(0);
  }
  function switchRole(r: Role) {
    setRole(r);
    navigate(r === "Karyawan" ? "Absensi saya" : "Ringkasan");
    setDay(today);
    setDialog(null);
    setMsg("");
  }
  function visitor(t: Tab, f = options[0]) {
    navigate(t);
    setFilter(f);
  }
  function history(p: Staff) {
    setSelected(p);
    setFrom([start, dayOffset(day, -6)].sort()[1]);
    setTo(day);
    setDialog("history");
  }
  function periodFields() {
    return (
      <div className="rh-range">
        <label>
          Dari tanggal
          <input
            type="date"
            min={start}
            max={to}
            value={from}
            onChange={(e) => {
              if (e.target.value) setFrom(e.target.value);
            }}
          />
        </label>
        <label>
          Sampai tanggal
          <input
            type="date"
            min={from}
            max={today}
            value={to}
            onChange={(e) => {
              if (e.target.value) setTo(e.target.value);
            }}
          />
        </label>
      </div>
    );
  }
  const validRange = from >= start && from <= to && to <= today;
  const dates: string[] = [];
  if (validRange) {
    for (let d = to; d >= from; d = dayOffset(d, -1)) dates.push(d);
  }
  function exportData() {
    if (!validRange) return;
    const values: (string | number)[][] = [
      [
        "Tanggal shift",
        "Karyawan",
        "Unit",
        "Jadwal",
        "Jam masuk",
        "Lokasi masuk",
        "Jam pulang",
        "Lokasi pulang",
        "Status",
        "Terlambat masuk (menit)",
        "Pulang lebih awal (menit)",
      ],
    ];
    dates.forEach((d) =>
      scoped.forEach((person) => {
        const e = getRecord(person, d),
          f = timing(e, tol);
        values.push([
          d,
          person.name,
          units[person.unit],
          timeText(e.start) + "–" + timeText(e.end),
          timeText(e.clockIn),
          e.locIn,
          timeText(e.clockOut),
          e.locOut,
          status(e, today),
          f.late,
          f.early,
        ]);
      }),
    );
    csvDownload(values, "rekap-absensi-" + from + "_" + to + ".csv");
    setDialog(null);
    setMsg("Rekap CSV siap diunduh.");
  }
  const navItems: Tab[] =
    role === "Karyawan"
      ? ["Absensi saya"]
      : ["Ringkasan", "Kehadiran", "Karyawan"];
  const navIcons = {
    Ringkasan: LayoutDashboard,
    Kehadiran: Clock3,
    Karyawan: Users,
    "Absensi saya": Fingerprint,
  };
  const title = {
    Ringkasan: "Ringkasan kehadiran",
    Kehadiran: "Daftar kehadiran",
    Karyawan: "Direktori karyawan",
    "Absensi saya": "Absensi saya",
  }[tab];
  const subtitles = {
    Ringkasan: "Pantau kehadiran, ketepatan waktu, dan aktivitas tim Anda.",
    Kehadiran: "Periksa waktu masuk dan pulang setiap anggota tim.",
    Karyawan: "Pilih karyawan untuk melihat riwayat absensinya.",
    "Absensi saya":
      "Catat waktu masuk dan pulang dengan lokasi dan foto langsung.",
  };
  const rangeError = !validRange && (
    <p className="rh-error">
      Pilih rentang tanggal yang tersedia dalam 61 hari terakhir.
    </p>
  );
  return (
    <div className={role === "Karyawan" ? "rh rh-employee" : "rh"}>
      <aside className="rh-side">
        <div className="rh-brand">
          <span className="rh-brand-mark">
            <Fingerprint size={25} strokeWidth={2.2} />
          </span>
          Ruang<span>Hadir</span>
        </div>
        <div className="rh-nav-caption">RUANG KERJA</div>
        <nav className="rh-nav" aria-label="Menu absensi">
          {navItems.map((t) => {
            const I = navIcons[t];
            return (
              <button
                key={t}
                className={t === tab ? "selected" : ""}
                aria-current={t === tab ? "page" : undefined}
                onClick={() => navigate(t)}
              >
                <I size={19} />
                <span>{t}</span>
              </button>
            );
          })}
        </nav>
        <div className="rh-side-foot">
          {role === "HR/Admin" && (
            <button onClick={() => setDialog("settings")}>
              <Settings2 size={18} />
              Pengaturan demo
            </button>
          )}
          <a href="/home">
            <House size={18} />
            Menu utilitas
          </a>
          <button className="rh-profile" onClick={() => setDialog("role")}>
            <span className="rh-user">{initials(profile)}</span>
            <span>
              <strong>{profile}</strong>
              <small>{role}</small>
            </span>
            <ChevronDown size={16} />
          </button>
        </div>
      </aside>
      <div className="rh-wrap">
        <header className="rh-header">
          <div className="rh-crumb">
            <PanelLeftClose size={16} />
            <span>Workspace</span>
            <b>/</b>
            <strong>{tab}</strong>
          </div>
          <div className="rh-logos">
            {logos.map(([name, file]) => (
              <img key={name} src={"/logo/" + file} alt={name} />
            ))}
          </div>
          <button
            className="rh-mobile-role"
            onClick={() => setDialog("role")}
            aria-label="Pilih peran demo"
          >
            {initials(profile)}
          </button>
        </header>
        <main className="rh-main">
          <div className="rh-title">
            <div>
              <div className="rh-eyebrow">
                <span />{" "}
                {role === "Karyawan" ? "PORTAL KARYAWAN" : "DASHBOARD ABSENSI"}
              </div>
              <h1>{title}</h1>
              <p>{subtitles[tab]}</p>
            </div>
            {role !== "Karyawan" && (
              <div className="rh-actions">
                {tab === "Ringkasan" && (
                  <button
                    className="rh-btn rh-trend-toggle"
                    aria-expanded={showTrend}
                    aria-controls="attendance-trend"
                    onClick={() => setShowTrend((value) => !value)}
                  >
                    <ChartColumn size={16} />
                    {showTrend ? "Sembunyikan tren" : "Tampilkan tren"}
                  </button>
                )}
                <label className="rh-date">
                  <CalendarDays size={16} />
                  <span>
                    {dateText(day, {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                  <ChevronDown size={13} />
                  <input
                    aria-label="Tanggal kehadiran"
                    type="date"
                    value={day}
                    min={start}
                    max={today}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v >= start && v <= today) {
                        setDay(v);
                        setPage(0);
                      }
                    }}
                  />
                </label>
                {role === "HR/Admin" && (
                  <button
                    className="rh-btn primary"
                    onClick={() => {
                      setFrom([start, day.slice(0, 8) + "01"].sort()[1]);
                      setTo(day);
                      setDialog("export");
                    }}
                  >
                    <Download size={16} />
                    Ekspor
                  </button>
                )}
              </div>
            )}
          </div>
          {msg && (
            <p className="rh-notice" role="status">
              <CircleCheck size={16} />
              {msg}
              <button aria-label="Tutup notifikasi" onClick={() => setMsg("")}>
                <X size={14} />
              </button>
            </p>
          )}
          {tab === "Absensi saya" ? (
            <CameraAttendance
              today={today}
              entry={getRecord(me, today)}
              tolerance={tol}
              onSave={(e) =>
                setRecords((current) => ({
                  ...current,
                  [me.id + "|" + today]: e,
                }))
              }
            />
          ) : (
            <>
              {tab === "Ringkasan" && (
                <>
                  <div className="rh-metrics">
                    <button
                      className="rh-metric flagship"
                      onClick={() =>
                        visitor(
                          "Kehadiran",
                          isToday ? "Di tempat kerja" : "Sudah absen masuk",
                        )
                      }
                    >
                      <span className="rh-m-title">
                        <span className="rh-stat-icon">
                          <Users size={18} />
                        </span>
                        {isToday ? "Di tempat kerja" : "Hadir pada tanggal ini"}
                      </span>
                      <span className="rh-number">
                        {active.length}
                        <small>/ {rows.length}</small>
                      </span>
                      <span className="rh-hero-foot">
                        <span className="rh-avatars">
                          {active.slice(0, 3).map((r) => (
                            <Avatar key={r.person.id} person={r.person} />
                          ))}
                        </span>
                        <span>
                          karyawan {isToday ? "sedang hadir" : "tercatat hadir"}
                        </span>
                      </span>
                    </button>
                    {[
                      {
                        name: "Terlambat masuk",
                        n: late,
                        icon: Clock3,
                        tone: "orange",
                        key: "late" as const,
                      },
                      {
                        name: "Pulang lebih awal",
                        n: early,
                        icon: LogOut,
                        tone: "purple",
                        key: "early" as const,
                      },
                    ].map(({ name, n, icon: I, tone, key }) => (
                      <button
                        key={key}
                        className="rh-card rh-metric"
                        onClick={() => visitor("Kehadiran", name)}
                      >
                        <span className="rh-m-title">
                          <span className={"rh-stat-icon " + tone}>
                            <I size={18} />
                          </span>
                          {name}
                        </span>
                        <span className="rh-number">
                          {n}
                          <small>orang</small>
                        </span>
                        <span className="rh-m-foot">
                          {key === "late"
                            ? "Melewati toleransi masuk"
                            : "Sebelum akhir shift"}
                        </span>
                        <MiniBars
                          tone={tone}
                          values={series.slice(-7).map((d) => d[key])}
                        />
                      </button>
                    ))}
                  </div>
                  {showTrend && (
                    <Trend
                      days={days}
                      series={series}
                      period={period}
                      onPeriod={setPeriod}
                    />
                  )}
                </>
              )}
              <section className="rh-card rh-list" ref={listRef}>
                <div className="rh-cardhead">
                  <div>
                    <h2>
                      {tab === "Karyawan"
                        ? "Karyawan"
                        : tab === "Ringkasan"
                          ? "Kehadiran karyawan"
                          : "Catatan kehadiran"}{" "}
                      <span className="rh-count">{rows.length}</span>
                    </h2>
                    <p>
                      {tab === "Karyawan"
                        ? "Riwayat dan penempatan anggota tim"
                        : dateText(day, {
                            weekday: "long",
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })}
                    </p>
                  </div>
                  {tab === "Ringkasan" && (
                    <button
                      className="rh-textbtn"
                      onClick={() => visitor("Kehadiran")}
                    >
                      Lihat semua
                    </button>
                  )}
                </div>
                <div className="rh-filters">
                  <label className="rh-search">
                    <Search size={16} />
                    <input
                      aria-label="Cari karyawan"
                      placeholder="Cari nama karyawan..."
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setPage(0);
                      }}
                    />
                  </label>
                  <div className="rh-select">
                    <Building2 size={15} />
                    <select
                      aria-label="Filter unit kerja"
                      value={unit}
                      onChange={(e) => {
                        setUnit(+e.target.value);
                        setPage(0);
                      }}
                    >
                      <option value={-1}>Semua unit</option>
                      {units.map((u, i) => (
                        <option key={u} value={i}>
                          {u}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={13} />
                  </div>
                  {tab !== "Karyawan" && (
                    <div className="rh-select">
                      <SlidersHorizontal size={15} />
                      <select
                        aria-label="Filter status"
                        value={filter}
                        onChange={(e) => {
                          setFilter(e.target.value);
                          setPage(0);
                        }}
                      >
                        {options.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                      <ChevronDown size={13} />
                    </div>
                  )}
                </div>
                <nav className="rh-paging" aria-label="Halaman daftar karyawan">
                  <div className="rh-page-info">
                    <strong aria-live="polite">
                      {matches.length
                        ? `${currentPage * batch + 1}–${Math.min((currentPage + 1) * batch, matches.length)} dari ${matches.length} karyawan`
                        : "0 karyawan"}
                    </strong>
                    {pages > 1 && (
                      <small>Geser daftar untuk pindah halaman</small>
                    )}
                  </div>
                  {pages > 1 && (
                    <div className="rh-page-controls">
                      <button
                        type="button"
                        aria-label="Halaman sebelumnya"
                        disabled={currentPage === 0}
                        onClick={() => changePage(currentPage - 1)}
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <div className="rh-page-strip" ref={pageStrip}>
                        {Array.from({ length: pages }, (_, i) => (
                          <button
                            type="button"
                            key={i}
                            aria-label={"Halaman " + (i + 1)}
                            aria-current={
                              currentPage === i ? "page" : undefined
                            }
                            onClick={() => changePage(i)}
                          >
                            {i + 1}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        aria-label="Halaman berikutnya"
                        disabled={currentPage + 1 >= pages}
                        onClick={() => changePage(currentPage + 1)}
                      >
                        <ChevronRight size={18} />
                      </button>
                    </div>
                  )}
                </nav>
                <div
                  className="rh-scroll"
                  onTouchStart={(event) => {
                    const points = event.touches;
                    swipeStart.current =
                      pages > 1 &&
                      points.length === 1 &&
                      window.matchMedia("(max-width: 650px)").matches
                        ? { x: points[0].clientX, y: points[0].clientY }
                        : null;
                  }}
                  onTouchCancel={() => {
                    swipeStart.current = null;
                  }}
                  onTouchEnd={(event) => {
                    const start = swipeStart.current;
                    swipeStart.current = null;
                    if (
                      !start ||
                      event.touches.length ||
                      !event.changedTouches.length
                    )
                      return;
                    const dx = event.changedTouches[0].clientX - start.x;
                    const dy = event.changedTouches[0].clientY - start.y;
                    if (Math.abs(dx) >= 55 && Math.abs(dx) > Math.abs(dy) * 1.5)
                      changePage(currentPage + (dx < 0 ? 1 : -1));
                  }}
                >
                  <table
                    className={
                      tab === "Karyawan" ? "rh-directory" : "rh-roster"
                    }
                  >
                    <thead>
                      <tr>
                        <th>Karyawan</th>
                        <th>Unit kerja</th>
                        {tab === "Karyawan" ? (
                          <th>Jadwal shift</th>
                        ) : (
                          <>
                            <th>Masuk</th>
                            <th>Pulang</th>
                            <th>Status</th>
                            <th>Keterangan</th>
                          </>
                        )}
                        <th>
                          <span className="rh-sr">Riwayat</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {matches
                        .slice(currentPage * batch, (currentPage + 1) * batch)
                        .map(({ person, entry: r }) => (
                          <tr key={person.id}>
                            <td className="rh-cell-person">
                              <button
                                className="rh-person"
                                onClick={() => history(person)}
                              >
                                <Avatar person={person} />
                                <span>
                                  <strong>{person.name}</strong>
                                  <small>{person.group}</small>
                                </span>
                              </button>
                            </td>
                            <td className="rh-cell-unit">
                              {units[person.unit]}
                            </td>
                            {tab === "Karyawan" ? (
                              <td
                                className="rh-cell-shift"
                                data-label="Jadwal shift"
                              >
                                {shifts[person.shift].name} ·{" "}
                                {timeText(r.start)}–{timeText(r.end)}
                              </td>
                            ) : (
                              <>
                                <td className="rh-cell-in" data-label="Masuk">
                                  {timeText(r.clockIn)}
                                </td>
                                <td className="rh-cell-out" data-label="Pulang">
                                  {timeText(r.clockOut)}
                                </td>
                                <td className="rh-cell-status">
                                  <Badge value={rowStatus(r)} />
                                  {day === today &&
                                    r.clockIn !== null &&
                                    r.clockOut === null &&
                                    minutesNow(r.day) > r.end && (
                                      <small className="rh-ended">
                                        Shift berakhir · Belum absen pulang
                                      </small>
                                    )}
                                </td>
                                <td className="rh-cell-note">
                                  <Remarks r={r} tolerance={tol} />
                                </td>
                              </>
                            )}
                            <td className="rh-cell-history">
                              <button
                                className="rh-iconbtn"
                                onClick={() => history(person)}
                                aria-label={"Riwayat " + person.name}
                              >
                                <History size={16} />
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
                {matches.length === 0 && (
                  <p className="rh-empty">
                    Tidak ada karyawan yang cocok dengan filter ini.
                  </p>
                )}
              </section>
            </>
          )}
          <footer className="rh-footer">
            <span>
              <i /> Data demo
            </span>
            <div className="rh-mobile-tools">
              <a href="/home">Menu utilitas</a>
              {role === "HR/Admin" && (
                <button onClick={() => setDialog("settings")}>
                  Pengaturan
                </button>
              )}
            </div>
            <button onClick={() => setDialog("role")}>
              Ganti peran · {role}
              <ChevronDown size={13} />
            </button>
          </footer>
        </main>
      </div>
      {dialog && (
        <Modal
          heading={
            {
              role: "Pilih peran demo",
              history: "Riwayat absensi",
              settings: "Pengaturan demo",
              export: "Ekspor rekap CSV",
            }[dialog]
          }
          onClose={() => setDialog(null)}
        >
          {dialog === "role" && (
            <div className="rh-rolelist">
              {(["HR/Admin", "Atasan", "Karyawan"] as Role[]).map((r) => (
                <button onClick={() => switchRole(r)} key={r}>
                  <span>
                    <strong>{r}</strong>
                    <small>
                      {
                        {
                          "HR/Admin": "Seluruh unit, pengaturan dan rekap CSV",
                          Atasan: "Kehadiran dan riwayat anggota tim",
                          Karyawan: "Absen masuk dan pulang",
                        }[r]
                      }
                    </small>
                  </span>
                  {role === r && <Check size={20} />}
                </button>
              ))}
            </div>
          )}
          {dialog === "settings" && (
            <Settings
              employees={employees}
              tolerance={tol}
              onSave={(list, t) => {
                setEmployees(list);
                setTol(t);
                setDialog(null);
                setMsg("Pengaturan demo diperbarui untuk sesi ini.");
              }}
            />
          )}
          {dialog === "export" && (
            <>
              <p>Unduh catatan semua unit untuk periode yang dipilih.</p>
              {periodFields()}
              {rangeError}
              <button
                className="rh-btn primary"
                disabled={!validRange}
                onClick={exportData}
              >
                <Download size={16} />
                Unduh CSV
              </button>
            </>
          )}
          {dialog === "history" && selected && (
            <>
              <div className="rh-history-person">
                <Avatar person={selected} />
                <div>
                  <strong>{selected.name}</strong>
                  <small>
                    {units[selected.unit]} · {selected.group}
                  </small>
                </div>
              </div>
              {periodFields()}
              {rangeError}
              <div className="rh-histories">
                {dates.map((d) => {
                  const e = getRecord(selected, d);
                  return (
                    <article key={d}>
                      <div className="rh-between">
                        <strong>
                          {dateText(d, {
                            weekday: "short",
                            day: "numeric",
                            month: "short",
                          })}
                        </strong>
                        <Badge value={status(e, today)} />
                      </div>
                      <small>
                        Shift {timeText(e.start)}–{timeText(e.end)} WIB
                      </small>
                      <div className="rh-punches">
                        {[
                          [e.clockIn, e.locIn, "Masuk"],
                          [e.clockOut, e.locOut, "Pulang"],
                        ].map(([time, loc, label]) => (
                          <div key={String(label)}>
                            <small>{label}</small>
                            <b>
                              {timeText(time as number | null)}{" "}
                              {typeof time === "number" && time >= 1440
                                ? "(+1 hari)"
                                : ""}
                            </b>
                            {loc && (
                              <small>
                                <MapPin size={12} />
                                {loc}
                              </small>
                            )}
                          </div>
                        ))}
                      </div>
                      <Remarks r={e} tolerance={tol} />
                      {d === today &&
                        e.clockIn !== null &&
                        e.clockOut === null &&
                        minutesNow(today) > e.end && (
                          <small>Shift berakhir · Belum absen pulang</small>
                        )}
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
function Settings({
  employees,
  tolerance,
  onSave,
}: {
  employees: Staff[];
  tolerance: number;
  onSave: (e: Staff[], t: number) => void;
}) {
  const [t, setT] = useState(tolerance),
    [id, setId] = useState(employees[0].id),
    [list, setList] = useState(employees);
  const p = list.find((x) => x.id === id)!;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(list, t);
      }}
    >
      <label>
        Toleransi masuk (menit)
        <input
          type="number"
          min={0}
          max={60}
          required
          value={t}
          onChange={(e) => setT(+e.target.value)}
        />
      </label>
      <label>
        Karyawan
        <select value={id} onChange={(e) => setId(+e.target.value)}>
          {list.map((p) => (
            <option value={p.id} key={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Unit kerja
        <select
          value={p.unit}
          onChange={(e) =>
            setList(
              list.map((x) =>
                x.id === id ? { ...x, unit: +e.target.value } : x,
              ),
            )
          }
        >
          {units.map((u, i) => (
            <option key={u} value={i}>
              {u}
            </option>
          ))}
        </select>
      </label>
      <label>
        Tim
        <select
          value={p.team}
          onChange={(e) =>
            setList(
              list.map((x) =>
                x.id === id ? { ...x, team: +e.target.value } : x,
              ),
            )
          }
        >
          <option value={1}>Tim Bayu Prakoso</option>
          <option value={2}>Tim lain</option>
        </select>
      </label>
      <label>
        Shift
        <select
          value={p.shift}
          onChange={(e) =>
            setList(
              list.map((x) =>
                x.id === id ? { ...x, shift: +e.target.value } : x,
              ),
            )
          }
        >
          {shifts.map((s, i) => (
            <option key={s.name} value={i}>
              {s.name} · {timeText(s.start)}–{timeText(s.end)}
            </option>
          ))}
        </select>
      </label>
      <button className="rh-btn primary">Simpan pengaturan</button>
    </form>
  );
}
