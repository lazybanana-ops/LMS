import { Report } from './report';
import { SelectField } from './select-field';
import { Link } from '@inertiajs/react';
import { ArrowUpRight, ChartColumn, ChartPie } from 'lucide-react';
import { useState } from 'react';
import { Empty } from './forms';
import { grades } from './types';
import type { Section } from './types';

export type GradeTotal = {
    grade: number;
    students: number;
    sections: number;
    teachers: number;
};

export function totalsByGrade(sections: Section[]): GradeTotal[] {
    return grades.map((grade) => {
        const classes = sections.filter((section) => section.grade === grade);
        return {
            grade,
            students: classes.reduce(
                (sum, section) => sum + section.students_count,
                0,
            ),
            sections: classes.length,
            teachers: new Set(
                classes.flatMap((row) =>
                    row.teachers.map((teacher) => teacher.id),
                ),
            ).size,
        };
    });
}

type Metric = 'students' | 'sections';

function GradeBars({
    grade,
    count,
    peak,
    metric,
    average,
    upperBound,
}: {
    grade: number;
    count: number;
    peak: boolean;
    metric: Metric;
    average: number;
    upperBound: number;
}) {
    const singular = metric === 'students' ? 'student' : 'section';
    const label = `${count} ${count === 1 ? singular : metric}`;
    const height = (value: number) => `${(value / upperBound) * 100}%`;

    return (
        <Link
            href={`/sections?grade=${grade}`}
            className={peak ? 'bar-pair peak' : 'bar-pair'}
            aria-label={`Grade ${grade}, ${label}. View sections`}
        >
            <span
                className="bar baseline"
                style={{ height: height(average) }}
            />
            <span className="bar count" style={{ height: height(count) }} />
            <span className="axis-label">Grade {grade}</span>
            <span
                className="bar-hint"
                style={{ bottom: height(Math.max(average, count)) }}
            >
                {label}
            </span>
        </Link>
    );
}

export function GradeChart({ totals }: { totals: GradeTotal[] }) {
    const [metric, setMetric] = useState<Metric>('students');
    const values = totals.map((item) => item[metric]);
    const total = values.reduce((sum, n) => sum + n, 0);
    const average = total / values.length;
    const highest = Math.max(...values);
    const step = Math.max(1, Math.ceil(highest / 4));
    const upperBound = step * 4;

    return (
        <Report
            className="grade-chart"
            title={
                metric === 'students'
                    ? 'Enrollment by grade'
                    : 'Sections by grade'
            }
            action={
                <SelectField
                    label="Chart measure"
                    value={metric}
                    options={[
                        { value: 'students', label: 'Students' },
                        { value: 'sections', label: 'Sections' },
                    ]}
                    onChange={(value) =>
                        setMetric(
                            value === 'students' ? 'students' : 'sections',
                        )
                    }
                />
            }
        >
            {average === 0 ? (
                <Empty icon={ChartColumn}>
                    No {metric} recorded this year.
                </Empty>
            ) : (
                <>
                    <div className="chart-key">
                        <span>
                            <strong>{total.toLocaleString()}</strong> {metric}
                        </span>
                        <span>
                            <strong>{Number(average.toFixed(1))}</strong>{' '}
                            average
                        </span>
                    </div>
                    <div className="plot">
                        {[0, 1, 2, 3, 4].map((index) => (
                            <span
                                aria-hidden="true"
                                key={index}
                                className="gridline"
                                style={{ bottom: index * 25 + '%' }}
                            >
                                <i>{step * index}</i>
                            </span>
                        ))}
                        {totals.map((item) => (
                            <GradeBars
                                key={item.grade}
                                grade={item.grade}
                                peak={
                                    highest > average &&
                                    item[metric] === highest
                                }
                                count={item[metric]}
                                metric={metric}
                                average={average}
                                upperBound={upperBound}
                            />
                        ))}
                    </div>
                </>
            )}
        </Report>
    );
}

const bands = [
    { name: 'Grades 1–2', color: 'var(--indigo)' },
    { name: 'Grades 3–4', color: 'var(--chart-2)' },
    { name: 'Grades 5–6', color: 'var(--success)' },
];

export function GradeDistribution({
    totals,
    year,
}: {
    totals: GradeTotal[];
    year?: string;
}) {
    const total = totals.reduce((sum, row) => sum + row.students, 0);
    return (
        <Report
            className="distribution"
            title="Student distribution"
            detail={year ? 'Academic year ' + year : 'No academic year set'}
            action={
                <Link
                    className="icon"
                    href="/sections"
                    aria-label="View sections"
                >
                    <ArrowUpRight />
                </Link>
            }
        >
            {total === 0 ? (
                <Empty icon={ChartPie}>No students enrolled yet.</Empty>
            ) : (
                <DistributionChart totals={totals} total={total} />
            )}
        </Report>
    );
}

function DistributionChart({
    totals,
    total,
}: {
    totals: GradeTotal[];
    total: number;
}) {
    const groups = bands.map((band, index) => {
        const count = totals
            .slice(index * 2, index * 2 + 2)
            .reduce((sum, row) => sum + row.students, 0);
        return { ...band, count, percent: (count / total) * 100 };
    });
    return (
        <>
            <div className="donut">
                <svg
                    viewBox="0 0 120 120"
                    aria-hidden="true"
                    fill="none"
                    strokeWidth="13"
                >
                    <circle cx="60" cy="60" r="51" stroke="var(--line)" />
                    {groups.map(({ color, percent, name }, index) => {
                        const offset = groups
                            .slice(0, index)
                            .reduce((sum, segment) => sum + segment.percent, 0);
                        return (
                            <circle
                                key={name}
                                cx="60"
                                cy="60"
                                r="51"
                                stroke={color}
                                pathLength="100"
                                strokeDasharray={percent + ' 100'}
                                strokeDashoffset={-offset}
                                transform="rotate(-90 60 60)"
                            />
                        );
                    })}
                </svg>
                <div>
                    <strong>{total}</strong>
                    <small>Enrolled</small>
                </div>
            </div>
            <ul>
                {groups.map((group) => (
                    <li key={group.name}>
                        <i style={{ background: group.color }} />
                        {group.name}
                        <strong>{group.count}</strong>
                        <span>{Math.round(group.percent)}%</span>
                    </li>
                ))}
            </ul>
        </>
    );
}
