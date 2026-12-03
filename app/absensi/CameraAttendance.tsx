"use client";
import { useEffect, useRef, useState } from "react";
import {
  Camera,
  CircleCheck,
  Fingerprint,
  LocateFixed,
  MapPin,
  RotateCcw,
} from "lucide-react";
import { me, minutesNow, timeText, timing, type Entry } from "./model";
import { Modal } from "./Modal";
import { AttendanceClock } from "./AttendanceClock";

export function CameraAttendance({
  today,
  entry,
  tolerance,
  onSave,
}: {
  today: string;
  entry: Entry;
  tolerance: number;
  onSave: (e: Entry) => void;
}) {
  const [open, setOpen] = useState(false),
    [attempt, setAttempt] = useState(0),
    [photo, setPhoto] = useState(""),
    [location, setLocation] = useState(""),
    [error, setError] = useState(""),
    [ready, setReady] = useState(false);
  const video = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    saving = useRef(false);
  const inside = entry.clockIn !== null,
    complete = entry.clockOut !== null,
    action = inside ? "Absen Pulang" : "Absen Masuk";
  function stop() {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const fail = (message: string) => {
      if (!cancelled)
        setError((prev) => (prev ? prev + " " + message : message));
    };
    if (!navigator.mediaDevices?.getUserMedia)
      fail(
        "Kamera memerlukan browser yang mendukung akses kamera melalui HTTPS.",
      );
    else
      navigator.mediaDevices
        .getUserMedia({ video: { facingMode: "user" }, audio: false })
        .then((s) => {
          if (cancelled) {
            s.getTracks().forEach((t) => t.stop());
            return;
          }
          stream.current = s;
          if (video.current) video.current.srcObject = s;
        })
        .catch(() =>
          fail(
            "Kamera belum dapat diakses. Izinkan penggunaan kamera atau periksa perangkat.",
          ),
        );
    if (!navigator.geolocation)
      fail("Browser ini belum mendukung akses lokasi.");
    else
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (!cancelled)
            setLocation(
              pos.coords.latitude.toFixed(5) +
                ", " +
                pos.coords.longitude.toFixed(5),
            );
        },
        () =>
          fail(
            "Lokasi belum tersedia. Aktifkan lokasi dan izinkan akses di browser.",
          ),
        { enableHighAccuracy: true, maximumAge: 0, timeout: 18000 },
      );
    return () => {
      cancelled = true;
      stop();
    };
  }, [open, attempt]);
  function reset() {
    saving.current = false;
    setPhoto("");
    setLocation("");
    setError("");
    setReady(false);
  }
  function capture() {
    const v = video.current;
    if (!v?.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = Math.min(v.videoWidth, 640);
    canvas.height = Math.round((v.videoHeight * canvas.width) / v.videoWidth);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    setPhoto(canvas.toDataURL("image/jpeg", 0.78));
    stop();
  }
  function save() {
    if (!photo || !location || saving.current || complete) return;
    saving.current = true;
    const now = minutesNow(today);
    onSave(
      inside
        ? { ...entry, clockOut: now, locOut: location, photoOut: photo }
        : { ...entry, clockIn: now, locIn: location, photoIn: photo },
    );
    setOpen(false);
    setPhoto("");
  }
  const flags = timing(entry, tolerance);
  return (
    <section className="rh-card rh-checkin">
      <AttendanceClock />
      <div className="rh-checkin-person">
        <span className="rh-employee-icon">
          <Fingerprint size={25} />
        </span>
        <div>
          <h2>{me.name}</h2>
          <p>
            Shift {timeText(entry.start)}–{timeText(entry.end)} WIB
          </p>
        </div>
      </div>
      <div className="rh-punches">
        <div>
          <small>Absen masuk</small>
          <b>{timeText(entry.clockIn)}</b>
          {entry.locIn && (
            <small>
              <MapPin size={12} />
              {entry.locIn}
            </small>
          )}
          {flags.late > 0 && <small>Terlambat masuk {flags.late} menit</small>}
        </div>
        <div>
          <small>Absen pulang</small>
          <b>{timeText(entry.clockOut)}</b>
          {entry.locOut && (
            <small>
              <MapPin size={12} />
              {entry.locOut}
            </small>
          )}
          {flags.early > 0 && (
            <small>Pulang lebih awal {flags.early} menit</small>
          )}
        </div>
      </div>
      {complete ? (
        <p className="rh-done">
          <CircleCheck size={18} />
          Absensi shift selesai.
        </p>
      ) : (
        <button
          className="rh-btn primary"
          onClick={() => {
            reset();
            setOpen(true);
          }}
        >
          <Camera size={17} />
          {action}
        </button>
      )}
      <p className="rh-safe">
        Demo ini menyimpan foto, lokasi, dan waktu perangkat sementara di tab
        ini. Data dihapus saat halaman dimuat ulang.
      </p>
      {open && (
        <Modal heading={action} onClose={() => setOpen(false)}>
          <AttendanceClock compact />
          <p>Posisikan wajah di depan kamera, lalu ambil foto.</p>
          <div className="rh-camera">
            {photo ? (
              <img src={photo} alt="Hasil foto absensi Anda" />
            ) : (
              <video
                ref={video}
                autoPlay
                playsInline
                muted
                onLoadedData={() => setReady(true)}
              />
            )}
          </div>
          <p className="rh-loc">
            <LocateFixed size={16} />
            {location
              ? "Lokasi tersedia · " + location
              : "Menunggu lokasi perangkat…"}
          </p>
          {error && (
            <p className="rh-error" role="alert">
              {error}
            </p>
          )}
          <div className="rh-actions rh-camera-actions">
            {error || photo ? (
              <button
                className="rh-btn"
                onClick={() => {
                  reset();
                  setAttempt((a) => a + 1);
                }}
              >
                <RotateCcw size={15} />
                Coba lagi
              </button>
            ) : null}
            {!photo ? (
              <button
                className="rh-btn primary"
                disabled={!ready}
                onClick={capture}
              >
                <Camera size={16} />
                Ambil foto
              </button>
            ) : (
              <button
                className="rh-btn primary"
                disabled={!location}
                onClick={save}
              >
                <CircleCheck size={16} />
                Simpan absen
              </button>
            )}
          </div>
        </Modal>
      )}
    </section>
  );
}
