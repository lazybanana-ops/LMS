import { Link } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import {
    BookOpen,
    Building2,
    CalendarDays,
    ClipboardList,
    FolderOpen,
    Gamepad2,
    GraduationCap,
    House,
    Map as MapIcon,
    Megaphone,
    PawPrint,
    Settings,
    UsersRound,
} from 'lucide-react';
import type { PropsWithChildren } from 'react';
import type { Role } from './types';

type NavigationItem = {
    label: string;
    path: string;
    icon: LucideIcon;
    match?: string;
    visible?: boolean;
};

export function portalNavigation(role: Role, hasSchool: boolean, path: string) {
    const admin = role === 'admin';
    function links(items: NavigationItem[]) {
        return items
            .filter((item) => item.visible !== false)
            .map((item) => {
                const prefix = item.match ?? item.path;
                return {
                    ...item,
                    active: path === prefix || path.startsWith(prefix + '/'),
                };
            });
    }

    const school = links([
        { label: 'Overview', path: '/dashboard', icon: House },
        {
            label: 'Announcements',
            path: '/announcements',
            icon: Megaphone,
            visible: hasSchool,
        },
        { label: 'People', path: '/people', icon: UsersRound, visible: admin },
    ]);
    const academics = links([
        {
            label: 'Sections',
            path: '/sections',
            icon: GraduationCap,
            visible: role !== 'parent',
        },
        {
            label: 'Subjects',
            path: '/subjects',
            icon: BookOpen,
            visible: role !== 'parent',
        },
        {
            label: 'Class materials',
            path: '/materials',
            icon: FolderOpen,
            visible: hasSchool && role !== 'parent',
        },
        {
            label: 'Quizzes',
            path: '/quizzes',
            icon: ClipboardList,
            visible: hasSchool && role !== 'parent',
        },
        { label: 'Learning maps', path: '/learning-maps', icon: MapIcon },
        {
            label: 'Class games',
            path: '/games',
            icon: Gamepad2,
            visible: role === 'teacher' || role === 'student',
        },
        {
            label: 'My pet',
            path: '/my-pet',
            icon: PawPrint,
            visible: role === 'student' && hasSchool,
        },
        {
            label: 'Academic years',
            path: '/academic-years',
            icon: CalendarDays,
            visible: admin,
        },
    ]);
    const settings = links([
        {
            label: 'School settings',
            path: '/school',
            icon: Building2,
            visible: admin,
        },
        {
            label: 'Account settings',
            path: '/settings/profile',
            icon: Settings,
            match: '/settings',
        },
    ]);
    const current = [...school, ...academics, ...settings].find(
        (item) => item.active,
    );
    return { school, academics, settings, current };
}

type NavigationGroupProps = PropsWithChildren<{
    title?: string;
    items: (NavigationItem & { active: boolean })[];
    onNavigate: () => void;
}>;

export function NavigationGroup({
    title,
    items,
    onNavigate,
    children,
}: NavigationGroupProps) {
    return (
        <nav aria-label={title ?? 'School'}>
            {title && <span>{title}</span>}
            {items.map(({ path, label, icon: Icon, active }) => (
                <Link
                    key={path}
                    href={path}
                    aria-current={active ? 'page' : undefined}
                    onClick={onNavigate}
                >
                    <Icon aria-hidden />
                    {label}
                </Link>
            ))}
            {children}
        </nav>
    );
}
