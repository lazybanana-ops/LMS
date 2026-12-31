import type { GridColDef } from '@mui/x-data-grid';
import { AccountStatus } from './account-status';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Link } from '@inertiajs/react';
import {
    ArrowLeft,
    GraduationCap,
    Megaphone,
    FolderOpen,
    ClipboardList,
    Presentation,
    SearchX,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { DataTable } from './data-table';
import { Editor, Empty, Title } from './forms';
import type { Member, Person, Roster, SectionSubject } from './types';

function RosterEditor({
    section,
    candidates,
}: {
    section: Roster;
    candidates: Person[];
}) {
    const enrolledIds = [...section.teachers, ...(section.students ?? [])].map(
        (person) => person.id,
    );
    const [selected, setSelected] = useState(enrolledIds);
    const [search, setSearch] = useState('');
    const selectedIdsFor = (role: string) =>
        candidates
            .filter(
                (candidate) =>
                    candidate.role === role && selected.includes(candidate.id),
            )
            .map((candidate) => candidate.id);
    const matches = candidates.filter(
        (candidate) =>
            (candidate.active || selected.includes(candidate.id)) &&
            (candidate.name + ' ' + candidate.email)
                .toLowerCase()
                .includes(search.toLowerCase()),
    );
    return (
        <Editor
            onOpen={() => {
                setSearch('');
                setSelected(enrolledIds);
            }}
            title="Manage roster"
            trigger={
                <>
                    <Users />
                    Manage roster
                </>
            }
            url={'/sections/' + section.id + '/roster'}
            method="put"
            submit="Save roster"
            data={() => ({
                teacher_ids: selectedIdsFor('teacher'),
                student_ids: selectedIdsFor('student'),
            })}
        >
            <Input
                type="search"
                aria-label="Search accounts"
                placeholder="Find a teacher or student"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
            />
            <div className="choices">
                {['teacher', 'student'].map((role) => (
                    <div key={role}>
                        <h3>
                            {role === 'teacher' ? 'Teachers' : 'Students'} ·{' '}
                            {selectedIdsFor(role).length} selected
                        </h3>
                        {matches
                            .filter((candidate) => candidate.role === role)
                            .map((candidate) => (
                                <Label className="check" key={candidate.id}>
                                    <Checkbox
                                        checked={selected.includes(
                                            candidate.id,
                                        )}
                                        onCheckedChange={(checked) =>
                                            setSelected(
                                                checked
                                                    ? [
                                                          ...selected,
                                                          candidate.id,
                                                      ]
                                                    : selected.filter(
                                                          (id) =>
                                                              id !==
                                                              candidate.id,
                                                      ),
                                            )
                                        }
                                    />
                                    <span>
                                        {candidate.name}{' '}
                                        {!candidate.active && '(inactive)'}
                                        <small>{candidate.email}</small>
                                    </span>
                                </Label>
                            ))}
                    </div>
                ))}
            </div>
            {!matches.length && (
                <Empty icon={SearchX}>
                    No matching accounts. Add accounts in People.
                </Empty>
            )}
        </Editor>
    );
}

const memberColumns: GridColDef<Member>[] = [
    {
        field: 'name',
        headerName: 'Name',
        flex: 1,
        minWidth: 120,
        renderCell: ({ row }) => <strong>{row.name}</strong>,
    },
    {
        field: 'active',
        headerName: 'Status',
        width: 135,
        renderCell: ({ row }) => <AccountStatus active={row.active} />,
    },
];

export function ClassList({
    section,
    subjects,
    candidates,
}: {
    section: Roster;
    subjects: SectionSubject[];
    candidates?: Person[];
}) {
    return (
        <>
            <Link href="/sections" className="text-link">
                <ArrowLeft />
                All sections
            </Link>
            <Title
                title={'Grade ' + section.grade + ' · ' + section.name}
                detail={'Academic year ' + section.academic_year.name}
            >
                {candidates && (
                    <RosterEditor
                        key={section.id}
                        section={section}
                        candidates={candidates}
                    />
                )}
            </Title>
            {section.academic_year.is_current && (
                <nav
                    className="actions mb-4"
                    aria-label="Section updates and work"
                >
                    {(
                        [
                            ['Announcements', '/announcements', Megaphone],
                            ['Class materials', '/materials', FolderOpen],
                            ['Quizzes', '/quizzes', ClipboardList],
                        ] as const
                    ).map(([label, path, Icon]) => (
                        <Link
                            key={path}
                            className="btn"
                            href={path}
                            data={{ section: section.id }}
                        >
                            <Icon aria-hidden />
                            {label}
                        </Link>
                    ))}
                </nav>
            )}
            <Card className="panel">
                <header>
                    <div>
                        <h2>Grade {section.grade} subjects</h2>
                        <p>
                            Everyone on this roster is assigned to these
                            subjects.
                        </p>
                    </div>
                </header>
                {subjects.map((subject) => (
                    <div className="row" key={subject.id}>
                        <span>
                            {section.academic_year.is_current ? (
                                <Link
                                    className="text-link"
                                    href={'/subjects/' + subject.id}
                                    data={{ section: section.id }}
                                >
                                    {subject.name}
                                </Link>
                            ) : (
                                <strong>{subject.name}</strong>
                            )}{' '}
                            · {subject.code}
                        </span>
                        {section.academic_year.is_current && (
                            <Link
                                className="text-link"
                                href="/learning-maps"
                                data={{
                                    grade: section.grade,
                                    section: section.id,
                                    subject: subject.id,
                                }}
                            >
                                Learning map
                            </Link>
                        )}
                    </div>
                ))}
                {!subjects.length && (
                    <div className="row">
                        No subjects assigned yet.
                        {candidates && (
                            <Link className="text-link" href="/subjects">
                                Add subjects
                            </Link>
                        )}
                    </div>
                )}
            </Card>
            {(
                [
                    ['Teachers', section.teachers, Presentation],
                    ['Students', section.students, GraduationCap],
                ] as const
            ).map(
                ([title, group, icon]) =>
                    group && (
                        <Card className="panel" key={title}>
                            <header>
                                <h2>
                                    {title} ({group.length})
                                </h2>
                            </header>
                            <DataTable
                                aria-label={title}
                                columns={memberColumns}
                                rows={group}
                                empty={
                                    <Empty icon={icon}>
                                        No {title.toLowerCase()} assigned yet.
                                    </Empty>
                                }
                            />
                        </Card>
                    ),
            )}
        </>
    );
}
