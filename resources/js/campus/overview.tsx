import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Link } from '@inertiajs/react';
import {
    ArrowRight,
    CalendarDays,
    CalendarRange,
    CircleCheck,
    Clock3,
    Presentation,
} from 'lucide-react';
import { PersonEditor } from './people';
import { SectionEditor } from './sections';
import { SectionPreview } from './section-preview';
import { Empty } from './forms';
import type { Portal, Year, Section, Period } from './types';
import { current, range } from './types';
import { SummaryCards } from './summary-cards';
import { Report } from './report';
import { GradeChart, GradeDistribution, totalsByGrade } from './enrollment';

function PeriodRow({ period, today }: { period: Period; today: string }) {
    const active = today >= period.starts_on && today <= period.ends_on;
    const Icon =
        today > period.ends_on ? CircleCheck : active ? Clock3 : CalendarDays;
    return (
        <li aria-current={active ? 'date' : undefined}>
            <Icon aria-hidden />
            <div>
                <strong>{period.name}</strong>
                <small>{range(period)}</small>
            </div>
            {active && <Badge className="status">Current</Badge>}
        </li>
    );
}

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
        <Report
            className="periods"
            title="Grading periods"
            detail={year?.name ?? 'School calendar'}
            action={
                admin && (
                    <Link
                        className="icon"
                        href="/academic-years"
                        aria-label="Manage calendar"
                    >
                        <CalendarDays />
                    </Link>
                )
            }
        >
            {year?.grading_periods.length ? (
                <ol className="period-list">
                    {year.grading_periods.map((period) => (
                        <PeriodRow
                            key={period.id}
                            period={period}
                            today={today}
                        />
                    ))}
                </ol>
            ) : (
                <Empty icon={CalendarRange}>No grading periods yet.</Empty>
            )}
        </Report>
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
            {!sections.length && (
                <Empty icon={Presentation}>No current sections assigned.</Empty>
            )}
        </Card>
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
            <SummaryCards
                portal={portal}
                sectionCount={currentSections.length}
                totals={totals}
            />
            <div className="overview-grid">
                <GradeChart totals={totals} />
                {calendar}
                <Card className="panel overview-sections">
                    <header>
                        <h2>Sections</h2>
                        <div className="actions">
                            <PersonEditor secondary />
                            <SectionEditor years={years} />
                        </div>
                    </header>
                    <SectionPreview sections={currentSections.slice(0, 6)} />
                    {currentSections.length > 6 && (
                        <Link href="/sections" className="row text-link">
                            View all sections <ArrowRight />
                        </Link>
                    )}
                </Card>
                <GradeDistribution totals={totals} year={year?.name} />
            </div>
        </>
    );
}
