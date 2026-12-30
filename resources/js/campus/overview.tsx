import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Link } from '@inertiajs/react';
import {
    ArrowRight,
    ArrowUpRight,
    BookOpen,
    CalendarDays,
    GraduationCap,
    Presentation,
    UsersRound,
} from 'lucide-react';
import { PersonEditor } from './people';
import { SectionEditor, SectionTable } from './sections';
import { Empty } from './forms';
import type { Portal, Year, Section } from './types';
import { current, range } from './types';

import { GradeChart, GradeDistribution, totalsByGrade } from './enrollment';

function Calendar({
    year,
    timezone,
    admin,
}: {
    year?: Year;
    timezone: string;
    admin: boolean;
}) {
    const today = new Intl.DateTimeFormat('sv-SE', {
        timeZone: timezone,
    }).format(new Date());
    return (
        <Card className="report periods">
            <header>
                <div>
                    <h2>Grading periods</h2>
                    <p>{year?.name ?? 'School calendar'}</p>
                </div>
                {admin && (
                    <Link
                        className="icon"
                        href="/academic-years"
                        aria-label="Manage calendar"
                    >
                        <CalendarDays />
                    </Link>
                )}
            </header>
            {year?.grading_periods.map((period) => (
                <div key={period.id} className="period-row">
                    <div>
                        <strong>{period.name}</strong>
                        <small>{range(period)}</small>
                    </div>
                    {today >= period.starts_on && today <= period.ends_on && (
                        <Badge className="status">Current</Badge>
                    )}
                </div>
            ))}
            {!year?.grading_periods.length && (
                <Empty>No grading periods yet.</Empty>
            )}
        </Card>
    );
}

function MySections({ sections }: { sections: Section[] }) {
    return (
        <Card className="panel">
            <header>
                <h2>My sections</h2>
                <Link className="text-link" href="/subjects">
                    View subjects <ArrowRight />
                </Link>
            </header>
            {sections.map((section) => (
                <Link
                    className="row"
                    key={section.id}
                    href={'/sections/' + section.id}
                >
                    <strong>
                        Grade {section.grade} · {section.name}
                    </strong>
                    <ArrowRight />
                </Link>
            ))}
            {!sections.length && <Empty>No current sections assigned.</Empty>}
        </Card>
    );
}

function SummaryCards({
    portal,
    sectionCount,
}: {
    portal: Portal;
    sectionCount: number;
}) {
    const { counts = {}, subjectCount } = portal;
    const cards = [
        {
            label: 'Students',
            value: counts.student ?? 0,
            icon: GraduationCap,
            path: '/people?role=student',
            detail: 'Active accounts',
        },
        {
            label: 'Teachers',
            value: counts.teacher ?? 0,
            icon: UsersRound,
            path: '/people?role=teacher',
            detail: 'Active accounts',
        },
        {
            label: 'Sections',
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
            {cards.map(({ label, value, icon: Icon, path, detail }) => (
                <Link key={path} className="summary-card" href={path}>
                    <div>
                        <span>
                            <Icon />
                        </span>
                        <ArrowUpRight />
                    </div>
                    <h2>{label}</h2>
                    <div>
                        <strong>{value.toLocaleString()}</strong>
                        <small>{detail}</small>
                    </div>
                </Link>
            ))}
        </div>
    );
}

export function Overview({
    portal,
    admin,
}: {
    portal: Portal;
    admin: boolean;
}) {
    const { years = [], sections = [], school } = portal;
    const year = current(years);
    const currentSections = sections.filter(
        (section) => section.academic_year_id === year?.id,
    );
    const calendar = (
        <Calendar
            year={year}
            timezone={school?.timezone ?? 'UTC'}
            admin={admin}
        />
    );
    if (!admin) {
        return (
            <div className="overview-grid">
                <MySections sections={currentSections} />
                {calendar}
            </div>
        );
    }
    const totals = totalsByGrade(currentSections);
    return (
        <>
            <div className="overview-grid">
                <div className="report-stack">
                    <SummaryCards
                        portal={portal}
                        sectionCount={currentSections.length}
                    />
                    <GradeChart totals={totals} />
                </div>
                <div className="report-stack">
                    <GradeDistribution totals={totals} year={year?.name} />
                    {calendar}
                </div>
            </div>
            <Card className="panel">
                <header>
                    <h2>Sections</h2>
                    <div className="actions">
                        <PersonEditor />
                        <SectionEditor years={years} />
                    </div>
                </header>
                <SectionTable sections={currentSections.slice(0, 6)} />
                {currentSections.length > 6 && (
                    <Link href="/sections" className="row text-link">
                        View all sections <ArrowRight />
                    </Link>
                )}
            </Card>
        </>
    );
}
