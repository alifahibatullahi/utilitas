'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    ArrowLeftRight, ArrowRight, ArrowUpRight, BookOpen, BrushCleaning, CalendarDays,
    Clock3, Cylinder, LayoutGrid, LockKeyhole, MessagesSquare, Moon, RefreshCw,
    SquarePen, Sun, Sunset, TriangleAlert, Users, Warehouse, type LucideIcon,
} from 'lucide-react';
import { useOperator } from '@/hooks/useOperator';
import {
    HOME_ADMIN_MENU_ITEMS, HOME_MENU_ITEMS, ROLE_LABELS, detectCurrentShift,
    getGroupForShift, type HomeMenuItem,
} from '@/lib/constants';
import { nowWIB } from '@/lib/utils';
import styles from './home.module.css';
import danantaraLogo from '../../public/logo/Danantara_Indonesia_(no_SW).png';
import pupukIndonesiaLogo from '../../public/logo/Logo_Pupuk_Indonesia__Persero_-removebg-preview.png';
import petrokimiaLogo from '../../public/logo/logo-PG-agro-trans-small-removebg-preview.png';

const MENU_ICONS: Record<string, LucideIcon> = {
    tank: Cylinder, edit: SquarePen, report: BookOpen, warning: TriangleAlert,
    storage: Warehouse, cleaning: BrushCleaning, forum: MessagesSquare, sync: RefreshCw, users: Users,
};

const SHIFT_INFO = {
    pagi: { label: 'Shift 1 · Pagi', time: '07.00–15.00', icon: Sun },
    sore: { label: 'Shift 2 · Sore', time: '15.00–23.00', icon: Sunset },
    malam: { label: 'Shift 3 · Malam', time: '23.00–07.00', icon: Moon },
};

const GROUP_DOT: Record<string, string> = {
    A: 'bg-cyan-500', B: 'bg-blue-500', C: 'bg-violet-500', D: 'bg-emerald-500', ND: 'bg-amber-500',
};

function MenuCard({ item }: { item: HomeMenuItem }) {
    const Icon = MENU_ICONS[item.icon] ?? LayoutGrid;
    const openNewTab = item.id === 'history' || /^https?:\/\//.test(item.path);
    const ActionIcon = item.comingSoon ? LockKeyhole : openNewTab ? ArrowUpRight : ArrowRight;
    const baseClass = 'relative grid min-h-16 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 bg-white py-3.5 sm:block sm:rounded-xl sm:border sm:border-stone-200 sm:p-6';
    const content = (
        <>
            <span className={`${styles.menuIcon} inline-flex size-9 items-center justify-center rounded-lg bg-stone-100 text-stone-700 sm:size-10`}>
                <Icon size={23} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div className="min-w-0 sm:mt-4">
                <h3 className="text-base leading-tight font-semibold sm:text-[17px] tracking-tight text-stone-900">{item.label}</h3>
                <p className="mt-0.5 text-sm leading-5 text-stone-600 sm:mt-1">{item.description}</p>
                {item.comingSoon && <span className="mt-2 block text-xs font-semibold text-slate-500">Segera hadir</span>}
            </div>
            <span className={`${styles.arrow} flex size-5 items-center justify-center rounded-full text-stone-500 sm:absolute sm:size-7 sm:top-6 sm:right-6`}>
                <ActionIcon size={15} aria-hidden="true" />
            </span>
        </>
    );

    if (item.comingSoon) return <div data-menu={item.id} className={baseClass} aria-disabled="true">{content}</div>;
    return (
        <Link data-menu={item.id} href={item.path} target={openNewTab ? '_blank' : undefined}
            rel={openNewTab ? 'noopener noreferrer' : undefined}
            className={`${baseClass} ${styles.menuLink}`}>
            {content}
        </Link>
    );
}

export default function HomePage() {
    const { operator, loading, logout } = useOperator();
    const router = useRouter();
    const [now, setNow] = useState(nowWIB);

    useEffect(() => {
        if (!loading && !operator) router.replace('/');
    }, [loading, operator, router]);

    useEffect(() => {
        const timer = setInterval(() => setNow(nowWIB()), 1000);
        return () => clearInterval(timer);
    }, []);

    if (loading) {
        return <div role="status" className="light-canvas grid min-h-screen place-items-center bg-stone-50 text-sm text-stone-700">Memuat beranda…</div>;
    }
    if (!operator) return null;

    const visible = (item: HomeMenuItem) => item.roles === 'all' || item.roles.includes(operator.role);
    const menus = HOME_MENU_ITEMS.filter(visible);
    const adminMenus = HOME_ADMIN_MENU_ITEMS.filter(visible);
    const role = ROLE_LABELS[operator.role];
    const hour = now.getHours();
    const greeting = hour < 4 || hour >= 19 ? 'malam' : hour < 11 ? 'pagi' : hour < 15 ? 'siang' : 'sore';
    const current = detectCurrentShift(now);
    const activeGroup = getGroupForShift(current.date, current.shift) || 'ND';
    const { label: shiftLabel, time: shiftTime, icon: ShiftIcon } = SHIFT_INFO[current.shift];
    const today = now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const clock = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const wrap = 'mx-auto w-full max-w-6xl px-4 sm:px-7 lg:px-10';
    const menuGrid = 'mt-2 grid sm:mt-5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3';

    return (
        <div className="light-canvas min-h-screen bg-white pb-8 font-sans sm:bg-stone-50 sm:pb-12 text-stone-900">
            <header className="border-b border-stone-200 bg-white">
                <div className={`${wrap} grid min-h-17 grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 py-1 sm:py-2 md:grid-cols-[auto_1fr_auto] md:gap-x-5`}>
                    <div className="col-span-full flex items-center justify-start gap-4 border-b border-stone-200 py-2.5 md:col-span-1 md:border-r md:border-b-0 md:py-0 md:pr-5">
                        <Image src={danantaraLogo} alt="Danantara Indonesia" sizes="122px" className="h-7 w-auto md:h-8" />
                        <Image src={pupukIndonesiaLogo} alt="Pupuk Indonesia" sizes="69px" className="h-7 w-auto md:h-8" />
                        <Image src={petrokimiaLogo} alt="Petrokimia Gresik" sizes="79px" className="h-7 w-auto md:h-8" />
                    </div>
                    <span className="text-base leading-tight font-bold tracking-tight sm:text-lg">Web Utilitas Batubara</span>
                    <button type="button" onClick={() => { logout(); router.push('/'); }}
                        className="flex min-h-[50px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-md px-1 text-xs font-semibold sm:min-h-11 sm:gap-2 sm:rounded-full sm:border sm:border-stone-300 hover:border-stone-500 hover:bg-stone-100 active:bg-stone-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-700 sm:px-4 sm:text-sm">
                        <ArrowLeftRight size={16} aria-hidden="true" /> Ganti Operator
                    </button>
                </div>
            </header>

            <main className={`${wrap} pt-4 sm:pt-7`}>
                <section aria-labelledby="home-greeting">
                    <div className="sm:py-2">
                        <p className="flex items-center gap-2 text-xs font-medium text-stone-600 sm:text-sm">
                            <CalendarDays size={15} aria-hidden="true" />{today}
                        </p>
                        <h1 id="home-greeting" className="mt-2 text-[clamp(1.6rem,4vw,2.75rem)] leading-tight font-semibold tracking-tight wrap-anywhere">
                            Selamat {greeting}, {operator.name.split(' ')[0]}
                        </h1>
                    </div>

                    <dl className="mt-4 grid grid-cols-[1fr_1.65fr_0.75fr] divide-x divide-stone-200 border-y border-stone-200 py-3 sm:grid-cols-3 sm:py-4">
                        <div>
                            <dt className="text-xs font-semibold text-stone-600">Waktu WIB</dt>
                            <dd className="mt-1 flex items-center gap-2 font-bold tabular-nums"><Clock3 size={16} aria-hidden="true" />{clock}</dd>
                        </div>
                        <div className="pl-3 sm:pl-6">
                            <dt className="text-xs font-semibold text-stone-600">Shift aktif</dt>
                            <dd className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 font-bold"><ShiftIcon size={16} aria-hidden="true" className="hidden sm:block" /><span>{shiftLabel}</span><span className="basis-full text-xs font-medium text-stone-600 sm:basis-auto">{shiftTime}</span></dd>
                        </div>
                        <div className="pl-3 sm:pl-6">
                            <dt className="text-xs font-semibold text-stone-600">Grup</dt>
                            <dd className="mt-1 flex items-center gap-2 font-bold"><span aria-hidden="true" className={`size-2 rounded-full ${GROUP_DOT[activeGroup] ?? GROUP_DOT.ND}`} /><span><span className="hidden sm:inline">Grup </span>{activeGroup}</span></dd>
                        </div>
                    </dl>
                </section>

                <nav aria-labelledby="operational-heading" className="mt-5 sm:mt-9">
                    <h2 id="operational-heading" className="text-lg font-semibold tracking-tight sm:text-2xl">Menu operasional</h2>
                    <div className={`${menuGrid} ${styles.operational} gap-2`}>
                        {menus.map(item => <MenuCard key={item.id} item={item} />)}
                    </div>
                </nav>
                {adminMenus.length > 0 && (
                    <nav aria-labelledby="admin-heading" className="mt-6 sm:mt-8">
                        <h2 id="admin-heading" className="text-lg font-semibold tracking-tight sm:text-2xl">Administrasi</h2>
                        <div className={`${menuGrid} max-sm:divide-y max-sm:divide-stone-200 max-sm:border-y max-sm:border-stone-200`}>
                            {adminMenus.map(item => <MenuCard key={item.id} item={item} />)}
                        </div>
                    </nav>
                )}
                <footer className="mt-5 flex flex-col gap-y-0.5 text-sm text-stone-600 sm:mt-7 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-2 sm:border-t sm:border-stone-200 sm:pt-4">
                    <span>Masuk sebagai <strong className="text-stone-800">{operator.name}</strong></span>
                    <span><span aria-hidden="true" className="hidden sm:inline">· </span>{role}{operator.group && !role.includes(`Group ${operator.group}`) && ` · Grup ${operator.group}`}</span>
                </footer>
            </main>
        </div>
    );
}
