import type { Metadata } from "next";
import Attendance from "./Attendance";
import { dayInJakarta } from "./model";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Absensi Karyawan | Web Utilitas Batubara",
};
export default function AttendancePage() {
  return <Attendance today={dayInJakarta()} />;
}
