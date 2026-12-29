import { Link, usePage } from '@inertiajs/react';
import {
    BookOpen,
    Building2,
    CalendarDays,
    GraduationCap,
    LayoutDashboard,
    LogOut,
    Menu,
    School,
    Settings,
    UsersRound,
    X,
} from 'lucide-react';
import type { PropsWithChildren } from 'react';
import { useState } from 'react';
import { roles } from './types';
import type { Portal } from './types';

export function Brand() {
    return (
        <span className="campus-logo">
            <svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
                <rect width="40" height="40" rx="11" fill="#285bdb" />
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
export default function Layout({ children }: PropsWithChildren) {
    const { props, url } = usePage<Portal>();
    const { user } = props.auth;
    const [open, setOpen] = useState(false);
    const links = [
        ['Overview', '/dashboard', LayoutDashboard],
        ['People', '/people', UsersRound],
        ['Sections', '/sections', GraduationCap],
        ['Subjects', '/subjects', BookOpen],
        ['Academic years', '/academic-years', CalendarDays],
        ['School settings', '/school', Building2],
    ] as const;
    return (
        <div className="campus shell">
            <aside className={open ? 'shown' : ''}>
                <Link href="/dashboard" className="brand-home">
                    <Brand />
                </Link>
                <nav aria-label="School">
                    {links
                        .filter(
                            ([, path]) =>
                                user.role === 'admin' ||
                                [
                                    '/dashboard',
                                    '/sections',
                                    '/subjects',
                                ].includes(path),
                        )
                        .map(([text, path, Icon]) => (
                            <Link
                                key={path}
                                href={path}
                                aria-current={
                                    url.split('?')[0] === path ||
                                    url.startsWith(path + '/')
                                        ? 'page'
                                        : undefined
                                }
                                onClick={() => setOpen(false)}
                            >
                                <Icon />
                                {text}
                            </Link>
                        ))}
                </nav>
                <nav className="bottom-links" aria-label="Account">
                    <Link
                        href="/settings/profile"
                        aria-current={
                            url.startsWith('/settings/') ? 'page' : undefined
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
            </aside>
            {open && (
                <button
                    className="shade"
                    aria-label="Close menu"
                    onClick={() => setOpen(false)}
                />
            )}
            <div className="area">
                <div className="topbar">
                    <button
                        type="button"
                        className="icon toggle"
                        aria-label="Navigation menu"
                        aria-expanded={open}
                        onClick={() => setOpen(!open)}
                    >
                        {open ? <X /> : <Menu />}
                    </button>
                    <div className="school-title">
                        <School />
                        {props.school?.name ?? 'School portal'}
                    </div>
                    <Link
                        href="/settings/profile"
                        className="account"
                        aria-label="Account settings"
                    >
                        <span>
                            {user.name
                                .split(' ')
                                .slice(0, 2)
                                .map((w) => w[0])
                                .join('')}
                        </span>
                        <div>
                            <strong>{user.name}</strong>
                            <small>{roles[user.role]}</small>
                        </div>
                    </Link>
                </div>
                <main>{children}</main>
            </div>
        </div>
    );
}
