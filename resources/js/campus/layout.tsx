import { Link, usePage } from '@inertiajs/react';
import {
    ChevronRight,
    LogOut,
    Menu,
    Moon,
    PanelLeft,
    School,
    Sun,
    X,
} from 'lucide-react';
import type { PropsWithChildren } from 'react';
import { useState } from 'react';
import { ButtonSoundProvider, SoundToggle } from '@/components/button-sounds';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useAppearance } from '@/hooks/use-appearance';
import { useInitials } from '@/hooks/use-initials';
import { Brand } from './brand';
import { roles } from './types';
import type { Portal } from './types';
import { NavigationGroup, portalNavigation } from './navigation';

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

function OverviewHeading({
    name,
    timeZone,
}: {
    name: string;
    timeZone?: string;
}) {
    const now = new Date();
    const hour = Number(
        new Intl.DateTimeFormat('en-US', {
            timeZone,
            hour: 'numeric',
            hourCycle: 'h23',
        }).format(now),
    );
    const greeting =
        hour < 12
            ? 'Good morning'
            : hour < 18
              ? 'Good afternoon'
              : 'Good evening';
    const today = new Intl.DateTimeFormat('en-US', {
        timeZone,
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
    }).format(now);

    return (
        <header className="page-identity">
            <h1>
                {greeting}, {name.trim().split(/\s+/)[0]}
            </h1>
            <p>{today}</p>
        </header>
    );
}

export default function Layout({ children }: PropsWithChildren) {
    return (
        <ButtonSoundProvider>
            <CampusShell>{children}</CampusShell>
        </ButtonSoundProvider>
    );
}

function CampusShell({ children }: PropsWithChildren) {
    const { props, url } = usePage<Portal>();
    const { user } = props.auth;
    const { school } = props;
    const initials = useInitials();
    const [open, setOpen] = useState(false);
    const path = url.split('?')[0];
    const isOverview = path === '/dashboard';
    const nav = portalNavigation(user.role, !!school, path);
    const closeMenu = () => setOpen(false);
    const overview =
        user.role === 'parent'
            ? 'Family overview'
            : user.role === 'admin'
              ? 'School overview'
              : 'My overview';

    return (
        <div
            className="campus shell"
            onKeyDown={(event) => {
                if (event.key === 'Escape') closeMenu();
            }}
        >
            <aside
                className="campus-sidebar"
                data-open={open}
                id="campus-sidebar"
            >
                <Link href="/dashboard" className="brand-home">
                    <Brand school={school?.name} />
                </Link>
                <NavigationGroup items={nav.school} onNavigate={closeMenu} />
                <NavigationGroup
                    title="Academics"
                    items={nav.academics}
                    onNavigate={closeMenu}
                />
                <NavigationGroup
                    title="Settings"
                    items={nav.settings}
                    onNavigate={closeMenu}
                >
                    <Link method="post" href="/logout" as="button">
                        <LogOut aria-hidden />
                        Sign out
                    </Link>
                </NavigationGroup>
                <Link
                    href="/settings/profile"
                    className="account"
                    aria-label="My profile"
                >
                    <Avatar>
                        <AvatarFallback>{initials(user.name)}</AvatarFallback>
                    </Avatar>
                    <span>
                        <strong>{user.name}</strong>
                        <small>{roles[user.role]}</small>
                    </span>
                    <ChevronRight aria-hidden />
                </Link>
            </aside>
            {open && (
                <Button
                    variant="ghost"
                    className="shade"
                    aria-label="Close menu"
                    onClick={closeMenu}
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
                    <PanelLeft aria-hidden />
                    <span className="topbar-location">
                        {isOverview
                            ? overview
                            : (nav.current?.label ?? school?.name ?? 'Campus')}
                    </span>
                    {school && user.role === 'admin' && (
                        <Button
                            asChild
                            variant="outline"
                            size="sm"
                            className="people-shortcut"
                        >
                            <Link href="/people" aria-label="Manage people">
                                <School aria-hidden />
                                <span>Manage people</span>
                            </Link>
                        </Button>
                    )}
                    <ThemeToggle />
                    <SoundToggle />
                </header>
                <main>
                    {isOverview && (
                        <OverviewHeading
                            name={user.name}
                            timeZone={school?.timezone}
                        />
                    )}
                    {children}
                </main>
            </div>
        </div>
    );
}
