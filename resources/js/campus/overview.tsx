import { Link } from '@inertiajs/react';
import {
    ArrowRight,
    BookOpen,
    CalendarDays,
    GraduationCap,
    Presentation,
    UsersRound,
} from 'lucide-react';
import { PersonEditor } from './people';
import { SectionEditor, SectionTable } from './sections';
import { Title, Empty } from './forms';
import type { Portal, Year, Section } from './types';
import { grades, current, range } from './types';

function Enrollment({ sections }: { sections: Section[] }) {
    const totals = grades.map((g) =>
        sections
            .filter((s) => s.grade === g)
            .reduce((n, s) => n + s.students_count, 0),
    );
    const max = Math.max(4, Math.ceil(Math.max(...totals) / 4) * 4);
    return (
        <section className="panel enrollment">
            <header>
                <h2>Enrollment by grade</h2>
                <Link href="/sections" className="text-link">
                    View sections <ArrowRight />
                </Link>
            </header>
            {totals.some(Boolean) ? (
                <div className="plot">
                    {[0, 1, 2, 3, 4].map((n) => (
                        <span
                            className="gridline"
                            key={n}
                            style={{ bottom: n * 25 + '%' }}
                        >
                            <i>{(max * n) / 4}</i>
                        </span>
                    ))}
                    {totals.map((n, i) => (
                        <Link
                            href="/sections"
                            key={i}
                            title={n + ' students in Grade ' + (i + 1)}
                            className="bar"
                            style={{ height: (100 * n) / max + '%' }}
                        >
                            <b>{n}</b>
                            <span>Grade {i + 1}</span>
                        </Link>
                    ))}
                </div>
            ) : (
                <Empty>Assign students to sections to see enrollment.</Empty>
            )}
        </section>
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
        <section className="panel periods">
            <header>
                <h2>Grading periods</h2>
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
                <div key={period.id} className="row">
                    <div>
                        <strong>{period.name}</strong>
                        <small>{range(period)}</small>
                    </div>
                    {today >= period.starts_on && today <= period.ends_on && (
                        <span className="status">Current</span>
                    )}
                </div>
            ))}
            {!year?.grading_periods.length && (
                <Empty>No grading periods yet.</Empty>
            )}
        </section>
    );
}

export function Overview({
    portal,
    admin,
}: {
    portal: Portal;
    admin: boolean;
}) {
    const {
        years = [],
        sections = [],
        counts = {},
        subjectCount,
        school,
    } = portal;
    const year = current(years);
    const currentSections = sections.filter(
        (s) => s.academic_year_id === year?.id,
    );
    const stats = [
        [
            'Students',
            counts.student ?? 0,
            GraduationCap,
            '/people?role=student',
        ],
        ['Teachers', counts.teacher ?? 0, UsersRound, '/people?role=teacher'],
        ['Sections', currentSections.length, Presentation, '/sections'],
        ['Subjects', subjectCount ?? 0, BookOpen, '/subjects'],
    ] as const;
    return (
        <>
            <Title
                title={admin ? 'School overview' : 'My overview'}
                detail={
                    year ? 'Academic year ' + year.name : 'No academic year set'
                }
            >
                {admin && <PersonEditor />}
            </Title>
            {admin && (
                <div className="panel stats">
                    {stats.map(([label, n, Icon, path]) => (
                        <Link href={path} key={label}>
                            <Icon />
                            <div>
                                <p>{label}</p>
                                <strong>{n}</strong>
                            </div>
                        </Link>
                    ))}
                </div>
            )}
            {admin && !years.length && (
                <section className="panel">
                    <header>
                        <h2>Set up your first academic year</h2>
                        <Link href="/academic-years" className="text-link">
                            Open calendar <ArrowRight />
                        </Link>
                    </header>
                </section>
            )}
            <div className="columns">
                {admin ? (
                    <Enrollment sections={currentSections} />
                ) : (
                    <section className="panel">
                        <header>
                            <h2>My sections</h2>
                            <Link className="text-link" href="/subjects">
                                View subjects <ArrowRight />
                            </Link>
                        </header>
                        {currentSections.map((s) => (
                            <Link
                                className="row"
                                key={s.id}
                                href={'/sections/' + s.id}
                            >
                                <strong>
                                    Grade {s.grade} · {s.name}
                                </strong>
                                <ArrowRight />
                            </Link>
                        ))}
                        {!currentSections.length && (
                            <Empty>No current sections assigned.</Empty>
                        )}
                    </section>
                )}
                <Calendar
                    year={year}
                    timezone={school?.timezone ?? 'UTC'}
                    admin={admin}
                />
            </div>
            {admin && (
                <section className="panel">
                    <header>
                        <h2>Sections</h2>
                        <SectionEditor years={years} />
                    </header>
                    <SectionTable sections={currentSections.slice(0, 6)} />
                    {currentSections.length > 6 && (
                        <Link href="/sections" className="row text-link">
                            View all sections <ArrowRight />
                        </Link>
                    )}
                </section>
            )}
        </>
    );
}
