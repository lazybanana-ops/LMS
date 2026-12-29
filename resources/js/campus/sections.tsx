import { Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { Empty, Field, Grade, Remove, Title, RecordEditor } from './forms';
import type { Section, Year } from './types';
import { current } from './types';

function YearOptions({ years }: { years: Year[] }) {
    return years.map((year) => (
        <option key={year.id} value={year.id}>
            {year.name}
        </option>
    ));
}

export function SectionEditor({
    years,
    item,
    selected,
}: {
    years: Year[];
    item?: Section;
    selected?: number;
}) {
    if (!years.length)
        return (
            <Link className="btn primary" href="/academic-years">
                Set up academic year
            </Link>
        );
    return (
        <RecordEditor label="section" resource="/sections" id={item?.id}>
            <label>
                Academic year
                <select
                    name="academic_year_id"
                    defaultValue={
                        item?.academic_year_id ?? selected ?? current(years)?.id
                    }
                >
                    <YearOptions years={years} />
                </select>
            </label>
            <Grade grade={item?.grade} />
            <Field label="Section name" name="name" value={item?.name} />
        </RecordEditor>
    );
}

export function Sections({
    years,
    sections,
    admin,
}: {
    years: Year[];
    sections: Section[];
    admin: boolean;
}) {
    const [year, setYear] = useState(current(years)?.id);
    const filtered = sections.filter((s) => s.academic_year_id === year);
    return (
        <>
            <Title
                title="Sections"
                detail={
                    admin
                        ? 'Organize grades, teachers and student enrollment.'
                        : 'Your assigned classes by academic year.'
                }
            >
                {!!years.length && (
                    <select
                        aria-label="Academic year"
                        value={year}
                        onChange={(e) => setYear(Number(e.target.value))}
                    >
                        <YearOptions years={years} />
                    </select>
                )}
                {admin && <SectionEditor years={years} selected={year} />}
            </Title>
            <section className="panel">
                <SectionTable
                    sections={filtered}
                    editableYears={admin ? years : undefined}
                />
            </section>
        </>
    );
}

type SectionTableProps = {
    sections: Section[];
    editableYears?: Year[];
};

export function SectionTable({ sections, editableYears }: SectionTableProps) {
    return (
        <div className="scroll">
            <table>
                <thead>
                    <tr>
                        <th>Section</th>
                        <th>Grade</th>
                        <th>Teachers</th>
                        <th>Students</th>
                        <th aria-label="Actions" />
                    </tr>
                </thead>
                <tbody>
                    {sections.map((section) => (
                        <tr key={section.id}>
                            <td>
                                <Link
                                    href={'/sections/' + section.id}
                                    className="text-link"
                                >
                                    {section.name}
                                </Link>
                            </td>
                            <td>Grade {section.grade}</td>
                            <td>
                                {section.teachers
                                    .map((t) => t.name)
                                    .join(', ') || 'Unassigned'}
                            </td>
                            <td>{section.students_count}</td>
                            <td>
                                <div className="actions end">
                                    {editableYears && (
                                        <>
                                            <SectionEditor
                                                years={editableYears}
                                                item={section}
                                            />
                                            <Remove
                                                url={'/sections/' + section.id}
                                                name={section.name}
                                            />
                                        </>
                                    )}
                                    <Link
                                        className="icon"
                                        aria-label={'Open ' + section.name}
                                        href={'/sections/' + section.id}
                                    >
                                        <ArrowRight />
                                    </Link>
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
            {!sections.length && <Empty>No sections for this year.</Empty>}
        </div>
    );
}
