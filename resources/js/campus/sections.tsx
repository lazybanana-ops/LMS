import type { GridColDef } from '@mui/x-data-grid';
import { useIsMobile } from '@/hooks/use-mobile';
import { DataTable } from './data-table';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { allGrades, SelectField } from './select-field';
import { Link, usePage } from '@inertiajs/react';
import { ArrowRight, Presentation } from 'lucide-react';
import { useState } from 'react';
import { Empty, Field, Grade, Remove, Title, RecordEditor } from './forms';
import type { Section, Year } from './types';
import { current, teacherNames } from './types';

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
                    key={year + ':' + grade}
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

function SectionActions({
    section,
    years,
}: {
    section: Section;
    years?: Year[];
}) {
    const url = '/sections/' + section.id;
    return (
        <div className="actions end">
            {years && (
                <>
                    <SectionEditor years={years} item={section} />
                    <Remove url={url} name={section.name} />
                </>
            )}
            <Link
                className="icon"
                aria-label={'Open ' + section.name}
                href={url}
            >
                <ArrowRight />
            </Link>
        </div>
    );
}

function SectionTable({ sections, editableYears }: SectionTableProps) {
    const mobile = useIsMobile();
    const columns: GridColDef<Section>[] = [
        {
            field: 'name',
            headerName: 'Section',
            flex: 1,
            minWidth: mobile ? 120 : 150,
            renderCell: ({ row }) => (
                <div>
                    <Link href={'/sections/' + row.id} className="text-link">
                        {row.name}
                    </Link>
                    {mobile && (
                        <>
                            <small>
                                Grade {row.grade} · {row.students_count}{' '}
                                students
                            </small>
                            <small>{teacherNames(row)}</small>
                        </>
                    )}
                </div>
            ),
        },
        {
            field: 'grade',
            headerName: 'Grade',
            width: 116,
            type: 'number',
            align: 'left',
            headerAlign: 'left',
            valueFormatter: (grade: number) => 'Grade ' + grade,
        },
        {
            field: 'teachers',
            headerName: 'Teachers',
            flex: 1.4,
            minWidth: 165,
            valueGetter: (_, row) => teacherNames(row),
        },
        {
            field: 'students_count',
            headerName: 'Students',
            type: 'number',
            width: 124,
        },
        {
            field: 'actions',
            headerName: 'Actions',
            sortable: false,
            resizable: false,
            width: editableYears ? (mobile ? 140 : 175) : 90,
            align: 'right',
            headerAlign: 'right',
            renderCell: ({ row }) => (
                <SectionActions section={row} years={editableYears} />
            ),
        },
    ];

    return (
        <DataTable
            aria-label="Sections"
            columns={columns}
            columnVisibilityModel={{
                grade: !mobile,
                teachers: !mobile,
                students_count: !mobile,
            }}
            rows={sections}
            empty={
                <Empty icon={Presentation}>
                    No sections match this selection.
                </Empty>
            }
        />
    );
}
