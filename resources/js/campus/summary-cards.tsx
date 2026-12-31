import { Link } from '@inertiajs/react';
import {
    ArrowUpRight,
    BookOpen,
    GraduationCap,
    Presentation,
    UsersRound,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { GradeTotal } from './enrollment';
import type { Portal } from './types';

function GradePreview({ values, label }: { values: number[]; label: string }) {
    const max = Math.max(...values);
    if (!max) return null;
    const description = `${label} by grade (1–6): ${values.join(', ')}`;
    return (
        <span
            className="grade-preview"
            title={description}
            role="img"
            aria-label={description}
        >
            {values.map((value, index) => (
                <span
                    key={index}
                    style={{ height: `${(value / max) * 100}%` }}
                />
            ))}
        </span>
    );
}

export function SummaryCards({
    portal,
    sectionCount,
    totals,
}: {
    portal: Portal;
    sectionCount: number;
    totals: GradeTotal[];
}) {
    const { counts = {}, subjectCount } = portal;
    const cards = [
        {
            label: 'Students',
            byGrade: totals.map((row) => row.students),
            series: 'Enrollment',
            value: counts.student ?? 0,
            icon: GraduationCap,
            path: '/people?role=student',
            detail: 'Active accounts',
        },
        {
            label: 'Teachers',
            byGrade: totals.map((row) => row.teachers),
            series: 'Assigned teachers',
            tone: 'amber',
            value: counts.teacher ?? 0,
            icon: UsersRound,
            path: '/people?role=teacher',
            detail: 'Active accounts',
        },
        {
            label: 'Sections',
            byGrade: totals.map((row) => row.sections),
            series: 'Sections',
            tone: 'green',
            value: sectionCount,
            icon: Presentation,
            path: '/sections',
            detail: 'This school year',
        },
        {
            label: 'Subjects',
            value: subjectCount ?? 0,
            icon: BookOpen,
            path: '/subjects',
            detail: 'All grades',
        },
    ];

    return (
        <div className="summary-cards">
            {cards.map(
                ({
                    label,
                    value,
                    icon: Icon,
                    path,
                    detail,
                    byGrade,
                    series,
                    tone,
                }) => (
                    <Link key={path} href={path}>
                        <Card className="summary-card" data-tone={tone}>
                            <h2>
                                <Icon aria-hidden />
                                {label}
                                <ArrowUpRight aria-hidden />
                            </h2>
                            <div>
                                <strong>{value.toLocaleString()}</strong>
                                <small>{detail}</small>
                                {byGrade && (
                                    <GradePreview
                                        values={byGrade}
                                        label={series}
                                    />
                                )}
                            </div>
                        </Card>
                    </Link>
                ),
            )}
        </div>
    );
}
