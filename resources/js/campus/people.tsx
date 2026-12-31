import type { GridColDef } from '@mui/x-data-grid';
import { useIsMobile } from '@/hooks/use-mobile';
import { DataTable } from './data-table';
import { AccountStatus } from './account-status';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { SelectField } from './select-field';
import { Link, router } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, Search, SearchX, Upload } from 'lucide-react';
import { useState } from 'react';
import { Editor, Empty, Field, Title, RecordEditor } from './forms';
import type { Directory, Person, Portal } from './types';
import { roles } from './types';

const roleOptions = Object.entries(roles).map(([value, label]) => ({
    value,
    label,
}));

export function PersonEditor({
    person,
    self = false,
    secondary,
}: {
    person?: Person;
    self?: boolean;
    secondary?: boolean;
}) {
    return (
        <RecordEditor
            label="person"
            secondary={secondary}
            resource="/people"
            id={person?.id}
            updateMethod="patch"
        >
            <Field label="Full name" name="name" value={person?.name} />
            <Field
                label="School email"
                name="email"
                type="email"
                value={person?.email}
            />
            <SelectField
                showLabel
                label="Role"
                name="role"
                options={roleOptions}
                defaultValue={person?.role ?? 'student'}
                disabled={self}
            />
            <Field
                label={
                    person ? 'New password (optional)' : 'Temporary password'
                }
                name="password"
                type="password"
                optional={!!person}
                hint="Use 12 or more characters with letters, numbers and symbols."
            />
            {person && !self && (
                <Label className="check">
                    <Checkbox name="active" defaultChecked={person.active} />
                    Account active
                </Label>
            )}
        </RecordEditor>
    );
}

export function DirectorySearch({
    url,
    initialSearch = '',
    role,
    tableFilters,
}: {
    url: string;
    initialSearch?: string;
    role?: string;
    tableFilters?: Portal['filters'];
}) {
    const [search, setSearch] = useState(initialSearch);
    function find(filter?: string) {
        router.get(
            url,
            { ...tableFilters, role: filter, search },
            { replace: true },
        );
    }

    return (
        <form
            className="tools"
            onSubmit={(e) => {
                e.preventDefault();
                find(role);
            }}
        >
            <Label className="search">
                <Search />
                <Input
                    aria-label={
                        role === undefined ? 'Find a student' : 'Find people'
                    }
                    placeholder="Search by name or email"
                    type="search"
                    maxLength={100}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
            </Label>
            {role !== undefined && (
                <SelectField
                    label="Filter by role"
                    value={role || 'all'}
                    options={[
                        { value: 'all', label: 'All roles' },
                        ...roleOptions,
                    ]}
                    onChange={(value) => find(value === 'all' ? '' : value)}
                />
            )}
            <Button type="submit" variant="outline" className="btn">
                Search
            </Button>
            {(initialSearch || role) && (
                <Link href={url} className="text-link">
                    Clear
                </Link>
            )}
        </form>
    );
}

export function DirectoryPagination({ people }: { people: Directory }) {
    return (
        <div className="row">
            <span>
                {people.from ?? 0}–{people.to ?? 0} of {people.total}
            </span>
            <div className="actions">
                {people.prev_page_url && (
                    <Button asChild variant="outline" className="btn">
                        <Link href={people.prev_page_url}>
                            <ArrowLeft />
                            Previous
                        </Link>
                    </Button>
                )}
                {people.next_page_url && (
                    <Button asChild variant="outline" className="btn">
                        <Link href={people.next_page_url}>
                            Next
                            <ArrowRight />
                        </Link>
                    </Button>
                )}
            </div>
        </div>
    );
}

function peopleColumns(
    viewerId: number,
    mobile: boolean,
): GridColDef<Person>[] {
    return [
        {
            field: 'name',
            headerName: 'Name',
            flex: 1,
            minWidth: mobile ? 145 : 170,
            renderCell: ({ row }) => (
                <div>
                    <strong>{row.name}</strong>
                    {mobile && (
                        <>
                            <small>{row.email}</small>
                            <small>
                                {roles[row.role]} ·{' '}
                                {row.active ? 'Active' : 'Inactive'}
                            </small>
                        </>
                    )}
                </div>
            ),
        },
        { field: 'email', headerName: 'Email', flex: 1.25, minWidth: 185 },
        {
            field: 'role',
            headerName: 'Role',
            width: 145,
            valueGetter: (_, person) => roles[person.role],
        },
        {
            field: 'active',
            headerName: 'Status',
            width: 130,
            renderCell: ({ row }) => <AccountStatus active={row.active} />,
        },
        {
            field: 'actions',
            headerName: 'Actions',
            align: 'right',
            headerAlign: 'right',
            sortable: false,
            resizable: false,
            width: mobile ? 132 : 155,
            renderCell: ({ row }) => (
                <div className="actions end">
                    {row.role === 'parent' && (
                        <Link
                            href={`/people/${row.id}/children`}
                            className="text-link"
                            aria-label={`Children of ${row.name}`}
                        >
                            Children
                        </Link>
                    )}
                    <PersonEditor person={row} self={row.id === viewerId} />
                </div>
            ),
        },
    ];
}

export function People({
    people,
    filters = {},
    id,
}: {
    people: Directory;
    filters: Portal['filters'];
    id: number;
}) {
    const mobile = useIsMobile();
    const columns = peopleColumns(id, mobile);
    const { sort = 'name', direction = 'asc' } = filters;
    const update = (query: Record<string, string | number>) => {
        router.get(
            '/people',
            { ...filters, ...query },
            {
                preserveScroll: true,
                preserveState: true,
            },
        );
    };

    return (
        <>
            <Title title="People" detail="Manage school accounts and access.">
                <Editor
                    title="Import people"
                    trigger={
                        <>
                            <Upload />
                            Import CSV
                        </>
                    }
                    url="/people/import"
                    className="btn"
                    submit="Import accounts"
                >
                    <p>
                        Use a CSV with up to 500 accounts, under 1 MB. Each row
                        needs a name, school email, role (student, parent,
                        teacher or admin) and a unique temporary password.
                    </p>
                    <a
                        className="text-link"
                        download="people.csv"
                        href="data:text/csv;charset=utf-8,name%2Cemail%2Crole%2Cpassword%0A"
                    >
                        Download CSV template
                    </a>
                    <Label>
                        Choose CSV file
                        <Input type="file" accept=".csv" name="file" required />
                    </Label>
                    <small>
                        Keep this file private and remove it after importing.
                    </small>
                </Editor>
                <PersonEditor />
            </Title>
            <Card className="panel">
                <DirectorySearch
                    url="/people"
                    initialSearch={filters.search}
                    role={filters.role ?? ''}
                    tableFilters={filters}
                />
                <DataTable
                    aria-label="School accounts"
                    rows={people.data}
                    columns={columns}
                    columnVisibilityModel={{
                        email: !mobile,
                        role: !mobile,
                        active: !mobile,
                    }}
                    rowCount={people.total}
                    hideFooter={false}
                    paginationMode="server"
                    paginationModel={{
                        page: people.current_page - 1,
                        pageSize: people.per_page,
                    }}
                    onPaginationModelChange={({ page, pageSize }) =>
                        update({
                            page: pageSize === people.per_page ? page + 1 : 1,
                            per_page: pageSize,
                        })
                    }
                    sortingMode="server"
                    sortModel={[{ field: sort, sort: direction }]}
                    onSortModelChange={([column]) =>
                        update({
                            sort: column?.field ?? 'name',
                            direction: column?.sort ?? 'asc',
                            page: 1,
                        })
                    }
                    empty={
                        <Empty icon={SearchX}>
                            No accounts found. Try a different search.
                        </Empty>
                    }
                />
            </Card>
        </>
    );
}
