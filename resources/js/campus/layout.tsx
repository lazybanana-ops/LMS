import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Link, usePage } from '@inertiajs/react';
import {
    BookOpen,
    Building2,
    CalendarDays,
    GraduationCap,
    LayoutDashboard,
    LogOut,
    Map as MapIcon,
    Menu,
    Moon,
    School,
    Settings,
    Sun,
    UsersRound,
    X,
} from 'lucide-react';
import type { PropsWithChildren } from 'react';
import { useState } from 'react';
import { useAppearance } from '@/hooks/use-appearance';
import { useInitials } from '@/hooks/use-initials';
import { SoundToggle } from '@/components/button-sounds';
import { roles } from './types';
import type { Portal } from './types';

export function Brand() {
    return (
        <span className="campus-logo">
            <svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
                <rect width="40" height="40" rx="11" fill="#464df5" />
                <path
                    d="M7 11Q13 10 19 14V30Q13 26 7 27ZM33 11Q27 10 21 14V30Q27 26 33 27Z"
                    fill="white"
                />
                <path
                    d="M13 7L20 10L27 7"
                    fill="none"
                    stroke="white"
                    strokeWidth="2"
                    strokeLinecap="round"
                />
            </svg>
            Campus
        </span>
    );
}

const navigation = [
    { label: 'Overview', path: '/dashboard', icon: LayoutDashboard },
    { label: 'People', path: '/people', icon: UsersRound, admin: true },
    {
        label: 'Sections',
        path: '/sections',
        icon: GraduationCap,
        classroom: true,
    },
    { label: 'Subjects', path: '/subjects', icon: BookOpen, classroom: true },
    { label: 'Learning maps', path: '/learning-maps', icon: MapIcon },
    {
        label: 'Academic years',
        path: '/academic-years',
        icon: CalendarDays,
        admin: true,
    },
];

function ThemeToggle() {
    const { resolvedAppearance, updateAppearance } = useAppearance();
    const dark = resolvedAppearance === 'dark';
    const label = dark ? 'Use light mode' : 'Use dark mode';
    return (
        <Button
            variant="ghost"
            size="icon"
            className="round-action"
            title={label}
            aria-label={label}
            onClick={() => updateAppearance(dark ? 'light' : 'dark')}
        >
            {dark ? <Sun /> : <Moon />}
        </Button>
    );
}

export default function Layout({ children }: PropsWithChildren) {
    const { props, url } = usePage<Portal>();
    const { user } = props.auth;
    const initials = useInitials();
    const admin = user.role === 'admin';
    const parent = user.role === 'parent';
    const overview = parent
        ? 'Family overview'
        : admin
          ? 'School overview'
          : 'My overview';
    const [open, setOpen] = useState(false);
    const path = url.split('?')[0];
    const isOverview = path === '/dashboard';
    const today = new Intl.DateTimeFormat('en-US', {
        timeZone: props.school?.timezone,
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
    }).format(new Date());
    return (
        <div
            className="campus shell"
            onKeyDown={(event) => {
                if (event.key === 'Escape') setOpen(false);
            }}
        >
            <aside className={open ? 'shown' : ''} id="campus-sidebar">
                <Link href="/dashboard" className="brand-home">
                    <Brand />
                </Link>
                <nav aria-label="School">
                    <span>Workspace</span>
                    {navigation
                        .filter(
                            (item) =>
                                (!item.admin || admin) &&
                                (!item.classroom || !parent),
                        )
                        .map(({ path: href, label, icon: Icon }) => (
                            <Link
                                key={href}
                                href={href}
                                aria-current={
                                    path === href || path.startsWith(href + '/')
                                        ? 'page'
                                        : undefined
                                }
                                onClick={() => setOpen(false)}
                            >
                                <Icon />
                                {label}
                            </Link>
                        ))}
                </nav>
                <nav aria-label="Preferences">
                    <span>Settings</span>
                    {admin && (
                        <Link
                            href="/school"
                            aria-current={
                                path === '/school' ? 'page' : undefined
                            }
                        >
                            <Building2 />
                            School settings
                        </Link>
                    )}
                    <Link
                        href="/settings/profile"
                        aria-current={
                            path.startsWith('/settings/') ? 'page' : undefined
                        }
                    >
                        <Settings />
                        Account settings
                    </Link>
                    <Link method="post" href="/logout" as="button">
                        <LogOut />
                        Sign out
                    </Link>
                </nav>
                {props.school && (
                    <div className="school-stamp">
                        <School />
                        <strong>{props.school.name}</strong>
                        {admin && (
                            <Button
                                asChild
                                variant="outline"
                                className="btn primary"
                            >
                                <Link href="/people">Manage people</Link>
                            </Button>
                        )}
                    </div>
                )}
            </aside>
            {open && (
                <Button
                    variant="ghost"
                    className="shade"
                    aria-label="Close menu"
                    onClick={() => setOpen(false)}
                />
            )}
            <div className="area">
                <header className="topbar">
                    <Button
                        variant="ghost"
                        size="icon"
                        className="round-action toggle"
                        aria-label="Navigation menu"
                        aria-controls="campus-sidebar"
                        aria-expanded={open}
                        onClick={() => setOpen(!open)}
                    >
                        {open ? <X /> : <Menu />}
                    </Button>
                    <div className="page-identity">
                        {isOverview ? (
                            <h1>{overview}</h1>
                        ) : (
                            <strong>{props.school?.name ?? 'Campus'}</strong>
                        )}
                        <p>{today}</p>
                    </div>
                    <ThemeToggle />
                    <SoundToggle />
                    <Link
                        href="/settings/profile"
                        className="account"
                        aria-label="My profile"
                    >
                        <Avatar>
                            <AvatarFallback className="bg-transparent">
                                {initials(user.name)}
                            </AvatarFallback>
                        </Avatar>
                        <div>
                            <strong>{user.name}</strong>
                            <small>{roles[user.role]}</small>
                        </div>
                    </Link>
                </header>
                <main>{children}</main>
            </div>
        </div>
    );
}
