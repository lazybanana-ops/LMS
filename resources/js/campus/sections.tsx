import {
    Table,
    TableHeader,
    TableBody,
    TableHead,
    TableRow,
    TableCell,
} from '@/components/ui/table';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { allGrades, SelectField } from './select-field';
import { Link, usePage } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { Empty, Field, Grade, Remove, Title, RecordEditor } from './forms';
import type { Section, Year } from './types';
import { current } from './types';

function yearOptions(years: Year[]) {
    return years.map(({ id, name }) => ({ value: id, label: name }));
}

export function SectionEditor({
    years,
    item,
    selected,
    selectedGrade,
}: {
    years: Year[];
    item?: Section;
    selected?: number;
    selectedGrade?: number;
}) {
    if (!years.length)
        return (
            <Button asChild variant="outline" className="btn primary">
                <Link href="/academic-years">Set up academic year</Link>
            </Button>
        );
    return (
        <RecordEditor label="section" resource="/sections" id={item?.id}>
            <SelectField
                label="Academic year"
                name="academic_year_id"
                showLabel
                options={yearOptions(years)}
                defaultValue={
                    item?.academic_year_id ?? selected ?? current(years)?.id
                }
            />
            <Grade grade={item?.grade ?? selectedGrade} />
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
    const { url } = usePage();
    const initialGrade =
        new URLSearchParams(url.split('?')[1]).get('grade') ?? '';
    const [grade, setGrade] = useState(initialGrade);
    const filtered = sections.filter(
        (section) =>
            section.academic_year_id === year &&
            (!grade || section.grade === Number(grade)),
    );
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
                <SelectField
                    label="Filter by grade"
                    value={grade || 'all'}
                    options={allGrades}
                    onChange={(value) => setGrade(value === 'all' ? '' : value)}
                />
                {!!years.length && (
                    <SelectField
                        label="Academic year"
                        value={year}
                        options={yearOptions(years)}
                        onChange={(value) => setYear(Number(value))}
                    />
                )}
                {admin && (
                    <SectionEditor
                        years={years}
                        selected={year}
                        selectedGrade={grade ? Number(grade) : undefined}
                    />
                )}
            </Title>
            <Card className="panel">
                <SectionTable
                    sections={filtered}
                    editableYears={admin ? years : undefined}
                />
            </Card>
        </>
    );
}

type SectionTableProps = {
    sections: Section[];
    editableYears?: Year[];
};

export function SectionTable({ sections, editableYears }: SectionTableProps) {
    return (
        <>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Section</TableHead>
                        <TableHead>Grade</TableHead>
                        <TableHead>Teachers</TableHead>
                        <TableHead>Students</TableHead>
                        <TableHead aria-label="Actions" />
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {sections.map((section) => (
                        <TableRow key={section.id}>
                            <TableCell>
                                <Link
                                    href={'/sections/' + section.id}
                                    className="text-link"
                                >
                                    {section.name}
                                </Link>
                            </TableCell>
                            <TableCell>Grade {section.grade}</TableCell>
                            <TableCell>
                                {section.teachers
                                    .map((t) => t.name)
                                    .join(', ') || 'Unassigned'}
                            </TableCell>
                            <TableCell>{section.students_count}</TableCell>
                            <TableCell>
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
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
            {!sections.length && (
                <Empty>No sections match this selection.</Empty>
            )}
        </>
    );
}
