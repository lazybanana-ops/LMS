import { Card } from '@/components/ui/card';
import { SelectField } from './select-field';
import { Link } from '@inertiajs/react';
import { ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import { Empty } from './forms';
import { grades } from './types';
import type { Section } from './types';

type GradeTotal = { grade: number; students: number; sections: number };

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
        };
    });
}

type Metric = 'students' | 'sections';

function GradeBars({
    grade,
    count,
    metric,
    average,
    upperBound,
}: {
    grade: number;
    count: number;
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
            className="bar-pair"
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
    const average = values.reduce((sum, n) => sum + n, 0) / values.length;
    const step = Math.max(1, Math.ceil(Math.max(...values) / 4));
    const upperBound = step * 4;

    return (
        <Card className="report grade-chart">
            <header>
                <div>
                    <h2>
                        {metric === 'students' ? 'Enrollment' : 'Sections'} by
                        grade
                    </h2>
                    <p>Compared with the grade average</p>
                </div>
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
            </header>
            {average === 0 ? (
                <Empty>No {metric} recorded this year.</Empty>
            ) : (
                <>
                    <div className="chart-key">
                        <span>Average ({Number(average.toFixed(1))})</span>
                        <span>
                            {metric === 'students' ? 'Students' : 'Sections'}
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
                                count={item[metric]}
                                metric={metric}
                                average={average}
                                upperBound={upperBound}
                            />
                        ))}
                    </div>
                </>
            )}
        </Card>
    );
}

const bands = [
    { name: 'Grades 1–2', color: 'var(--indigo)' },
    { name: 'Grades 3–4', color: 'var(--violet)' },
    { name: 'Grades 5–6', color: 'var(--coral)' },
];

export function GradeDistribution({
    totals,
    year,
}: {
    totals: GradeTotal[];
    year?: string;
}) {
    const total = totals.reduce((sum, row) => sum + row.students, 0);
    const groups = bands.map((band, index) => {
        const count = totals
            .slice(index * 2, index * 2 + 2)
            .reduce((sum, row) => sum + row.students, 0);
        return { ...band, count, percent: total ? (count / total) * 100 : 0 };
    });
    return (
        <Card className="report distribution">
            <header>
                <div>
                    <h2>Student distribution</h2>
                    <p>
                        {year
                            ? 'Academic year ' + year
                            : 'No academic year set'}
                    </p>
                </div>
                <Link
                    className="icon"
                    href="/sections"
                    aria-label="View sections"
                >
                    <ArrowUpRight />
                </Link>
            </header>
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
        </Card>
    );
}
