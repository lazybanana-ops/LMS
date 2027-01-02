import type { GridColDef } from '@mui/x-data-grid';
import { AccountStatus } from './account-status';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { SelectField } from './select-field';
import { Link, router } from '@inertiajs/react';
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
import { useEffect, useState } from 'react';
import { DataTable } from './data-table';
import { Editor, Empty, Title } from './forms';
import type { Member, Roster, SectionSubject } from './types';

type Candidate = Member & { email: string; assigned: boolean };
type Changes = Record<number, 'teacher' | 'student' | 'remove'>;
type Results = { data: Candidate[]; hasMore: boolean };

function RosterChoices({
    url,
    changes,
    onChange,
}: {
    url: string;
    changes: Changes;
    onChange: (changes: Changes) => void;
}) {
    const [role, setRole] = useState<'teacher' | 'student'>('student');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [results, setResults] = useState<Results | null | 'error'>(null);
    useEffect(() => {
        const controller = new AbortController();
        const params = new URLSearchParams({
            role,
            search,
            page: String(page),
        });
        const timer = window.setTimeout(
            async () => {
                try {
                    const response = await fetch(url + '?' + params, {
                        headers: { Accept: 'application/json' },
                        signal: controller.signal,
                    });
                    if (!response.ok) throw new Error();
                    const result: Results = await response.json();
                    if (!controller.signal.aborted) setResults(result);
                } catch {
                    if (!controller.signal.aborted) setResults('error');
                }
            },
            search ? 250 : 0,
        );
        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [url, role, search, page]);

    function go(next: number) {
        setResults(null);
        setPage(next);
    }
    return (
        <>
            <SelectField
                label="Account type"
                value={role}
                options={[
                    { value: 'student', label: 'Students' },
                    { value: 'teacher', label: 'Teachers' },
                ]}
                onChange={(value) => {
                    if (value !== role) {
                        setRole(value === 'teacher' ? 'teacher' : 'student');
                        go(1);
                    }
                }}
            />
            <Input
                type="search"
                maxLength={100}
                aria-label="Search accounts"
                placeholder="Search by name or email"
                value={search}
                onKeyDown={(event) => {
                    if (event.key === 'Enter') event.preventDefault();
                }}
                onChange={(event) => {
                    setSearch(event.target.value);
                    go(1);
                }}
            />
            {results === null ? (
                <p role="status">Loading accounts…</p>
            ) : results === 'error' ? (
                <p role="alert">
                    Could not load accounts. Try another search or reopen the
                    roster.
                </p>
            ) : (
                <>
                    <div className="choices" key={page}>
                        {results.data.map((person) => (
                            <Label className="check" key={person.id}>
                                <Checkbox
                                    checked={
                                        changes[person.id] === undefined
                                            ? person.assigned
                                            : changes[person.id] !== 'remove'
                                    }
                                    onCheckedChange={(checked) => {
                                        const next = { ...changes };
                                        if (checked === person.assigned)
                                            delete next[person.id];
                                        else
                                            next[person.id] = checked
                                                ? role
                                                : 'remove';
                                        onChange(next);
                                    }}
                                />
                                <span>
                                    {person.name}{' '}
                                    {!person.active && '(inactive)'}
                                    <small>{person.email}</small>
                                </span>
                            </Label>
                        ))}
                        {!results.data.length && (
                            <Empty icon={SearchX}>No matching accounts.</Empty>
                        )}
                    </div>
                    <div className="actions">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={page === 1}
                            onClick={() => go(page - 1)}
                        >
                            Previous
                        </Button>
                        <span>Page {page}</span>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={!results.hasMore}
                            onClick={() => go(page + 1)}
                        >
                            Next
                        </Button>
                    </div>
                </>
            )}
        </>
    );
}

function RosterEditor({ section }: { section: Roster }) {
    const url = '/sections/' + section.id + '/roster';
    const [changes, setChanges] = useState<Changes>({});
    const idsFor = (action: Changes[number]) =>
        Object.keys(changes)
            .map(Number)
            .filter((id) => changes[id] === action);
    return (
        <Editor
            onOpen={() => setChanges({})}
            title="Manage roster"
            trigger={
                <>
                    <Users /> Manage roster
                </>
            }
            url={url}
            method="patch"
            submit="Save roster"
            data={() => ({
                teacher_ids: idsFor('teacher'),
                student_ids: idsFor('student'),
                remove_ids: idsFor('remove'),
            })}
        >
            <RosterChoices url={url} changes={changes} onChange={setChanges} />
            <p role="status">
                {idsFor('teacher').length + idsFor('student').length} to add ·{' '}
                {idsFor('remove').length} to remove
            </p>
        </Editor>
    );
}

function loadMembers(
    group: string,
    page: number,
    sort: string,
    direction: string,
) {
    const url = new URL(window.location.href);
    url.searchParams.set(group + '_page', String(page));
    url.searchParams.set(group + '_sort', sort);
    url.searchParams.set(group + '_direction', direction);
    router.get(
        url.href,
        {},
        {
            only: ['section'],
            preserveScroll: true,
            preserveState: true,
            replace: true,
        },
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
    admin,
}: {
    section: Roster;
    subjects: SectionSubject[];
    admin: boolean;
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
                {admin && <RosterEditor key={section.id} section={section} />}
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
                        {admin && (
                            <Link className="text-link" href="/subjects">
                                Add subjects
                            </Link>
                        )}
                    </div>
                )}
            </Card>
            {(
                [
                    ['Teachers', 'teachers', Presentation],
                    ['Students', 'students', GraduationCap],
                ] as const
            ).map(([title, key, icon]) => {
                const group = section[key];
                const view = section[`${key}_view` as const];
                const count = section[`${key}_count` as const];
                return (
                    group &&
                    view && (
                        <Card className="panel" key={title}>
                            <header>
                                <h2>
                                    {title} ({count})
                                </h2>
                            </header>
                            <DataTable
                                aria-label={title}
                                columns={memberColumns}
                                rows={group}
                                paginationMode="server"
                                paginationModel={{
                                    page: view.page - 1,
                                    pageSize: 20,
                                }}
                                pageSizeOptions={[20]}
                                rowCount={count}
                                hideFooter={count <= 20}
                                onPaginationModelChange={({ page }) => {
                                    if (page + 1 !== view.page)
                                        loadMembers(
                                            key,
                                            page + 1,
                                            view.sort,
                                            view.direction,
                                        );
                                }}
                                sortingMode="server"
                                sortModel={[
                                    { field: view.sort, sort: view.direction },
                                ]}
                                onSortModelChange={([sort]) => {
                                    if (
                                        sort?.sort &&
                                        (sort.field !== view.sort ||
                                            sort.sort !== view.direction)
                                    )
                                        loadMembers(
                                            key,
                                            1,
                                            sort.field,
                                            sort.sort,
                                        );
                                }}
                                empty={
                                    <Empty icon={icon}>
                                        No {title.toLowerCase()} assigned yet.
                                    </Empty>
                                }
                            />
                        </Card>
                    )
                );
            })}
        </>
    );
}
