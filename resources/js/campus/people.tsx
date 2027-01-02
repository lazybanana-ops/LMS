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
import {
    ArrowLeft,
    ArrowRight,
    Pencil,
    Search,
    SearchX,
    Trash2,
    Upload,
} from 'lucide-react';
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
    tableFilters,
}: {
    url: string;
    initialSearch?: string;
    tableFilters?: Portal['filters'];
}) {
    const [search, setSearch] = useState(initialSearch);
    const { role, status, verification } = tableFilters ?? {};
    function find(field?: 'role' | 'status' | 'verification', value?: string) {
        const query: Record<string, string> = { ...tableFilters };
        if (search.trim()) query.search = search.trim();
        else delete query.search;
        if (field && value) {
            if (value === 'all') delete query[field];
            else query[field] = value;
        }
        router.get(url, query, { replace: true, preserveScroll: true });
    }

    return (
        <form
            className="tools"
            onSubmit={(e) => {
                e.preventDefault();
                find();
            }}
        >
            <Label className="search">
                <Search />
                <Input
                    aria-label={tableFilters ? 'Find people' : 'Find a student'}
                    placeholder={
                        tableFilters
                            ? 'Search by ID, name or email'
                            : 'Search by name or email'
                    }
                    type="search"
                    maxLength={100}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
            </Label>
            {tableFilters && (
                <>
                    <SelectField
                        label="Filter by role"
                        value={role || 'all'}
                        options={[
                            { value: 'all', label: 'All roles' },
                            ...roleOptions,
                        ]}
                        onChange={(value) => find('role', value)}
                    />
                    <SelectField
                        label="Filter by account status"
                        value={status || 'all'}
                        options={[
                            { value: 'all', label: 'All statuses' },
                            { value: 'active', label: 'Active' },
                            { value: 'inactive', label: 'Inactive' },
                        ]}
                        onChange={(value) => find('status', value)}
                    />
                    <SelectField
                        label="Filter by email verification"
                        value={verification || 'all'}
                        options={[
                            { value: 'all', label: 'All emails' },
                            { value: 'verified', label: 'Verified email' },
                            { value: 'unverified', label: 'Unverified email' },
                        ]}
                        onChange={(value) => find('verification', value)}
                    />
                </>
            )}
            <Button type="submit" variant="outline" className="btn">
                Search
            </Button>
            {(initialSearch || role || status || verification) && (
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
            field: 'id',
            headerName: 'ID',
            type: 'number',
            align: 'left',
            headerAlign: 'left',
            width: 90,
            valueFormatter: (id: number) => String(id),
        },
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
                            <small>ID {row.id}</small>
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

function BulkActions({
    selected,
    clear,
}: {
    selected: Person[];
    clear: () => void;
}) {
    const ids = selected.map((person) => person.id);
    const summary = (
        <ul className="max-h-36 overflow-auto text-sm">
            {selected.map((person) => (
                <li key={person.id}>
                    #{person.id} · {person.name}
                </li>
            ))}
        </ul>
    );
    return (
        <div className="row">
            <strong aria-live="polite">
                {ids.length} selected on this page
            </strong>
            <div className="actions">
                <Editor
                    title="Edit selected accounts"
                    trigger={
                        <>
                            <Pencil />
                            Edit selected
                        </>
                    }
                    url="/people"
                    method="patch"
                    className="btn"
                    onSuccess={clear}
                    data={(fields) => {
                        const role = fields.get('role');
                        const status = fields.get('status');
                        return {
                            ids,
                            ...(role && role !== 'keep' ? { role } : {}),
                            ...(status && status !== 'keep'
                                ? { active: status === 'active' }
                                : {}),
                        };
                    }}
                >
                    {summary}
                    <SelectField
                        showLabel
                        label="Role"
                        name="role"
                        defaultValue="keep"
                        options={[
                            { value: 'keep', label: 'Keep current roles' },
                            ...roleOptions,
                        ]}
                    />
                    <SelectField
                        showLabel
                        label="Account status"
                        name="status"
                        defaultValue="keep"
                        options={[
                            { value: 'keep', label: 'Keep current statuses' },
                            { value: 'active', label: 'Active' },
                            { value: 'inactive', label: 'Inactive' },
                        ]}
                    />
                </Editor>
                <Editor
                    title="Delete selected accounts?"
                    trigger={
                        <>
                            <Trash2 />
                            Delete selected
                        </>
                    }
                    url="/people"
                    method="delete"
                    className="btn remove"
                    submit={`Delete ${ids.length} ${ids.length === 1 ? 'account' : 'accounts'}`}
                    data={() => ({ ids })}
                    onSuccess={clear}
                >
                    <p>
                        This permanently deletes the listed accounts. Accounts
                        with school records or activity must be deactivated
                        instead.
                    </p>
                    {summary}
                </Editor>
                <Button variant="ghost" onClick={clear}>
                    Clear selection
                </Button>
            </div>
        </div>
    );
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
    const [ids, setIds] = useState<number[]>([]);
    const eligible = people.data.filter((person) => person.id !== id);
    const selected = eligible.filter((person) => ids.includes(person.id));
    const clear = () => setIds([]);
    const columns: GridColDef<Person>[] = [
        {
            field: 'selection',
            headerName: 'Select',
            width: 52,
            sortable: false,
            resizable: false,
            renderHeader: () => (
                <Checkbox
                    aria-label="Select all other accounts on this page"
                    disabled={!eligible.length}
                    checked={
                        !selected.length
                            ? false
                            : selected.length === eligible.length
                              ? true
                              : 'indeterminate'
                    }
                    onCheckedChange={(checked) =>
                        setIds(
                            checked ? eligible.map((person) => person.id) : [],
                        )
                    }
                />
            ),
            renderCell: ({ row }) => (
                <Checkbox
                    aria-label={`Select ${row.name}, ID ${row.id}`}
                    disabled={row.id === id}
                    checked={ids.includes(row.id)}
                    onCheckedChange={(checked) =>
                        setIds((current) =>
                            checked
                                ? [...current, row.id]
                                : current.filter((item) => item !== row.id),
                        )
                    }
                />
            ),
        },
        ...peopleColumns(id, mobile),
    ];
    const { sort = 'name', direction = 'asc' } = filters;
    const update = (query: Record<string, string | number>) => {
        clear();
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
                    tableFilters={filters}
                />
                {selected.length > 0 && (
                    <BulkActions selected={selected} clear={clear} />
                )}
                <DataTable
                    aria-label="School accounts"
                    rows={people.data}
                    columns={columns}
                    columnVisibilityModel={{
                        id: !mobile,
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
                    onPaginationModelChange={({ page, pageSize }) => {
                        if (
                            page === people.current_page - 1 &&
                            pageSize === people.per_page
                        )
                            return;
                        update({
                            page: pageSize === people.per_page ? page + 1 : 1,
                            per_page: pageSize,
                        });
                    }}
                    sortingMode="server"
                    sortModel={[{ field: sort, sort: direction }]}
                    onSortModelChange={([column]) => {
                        const field = column?.field ?? 'name';
                        const order = column?.sort ?? 'asc';
                        if (field === sort && order === direction) return;
                        update({ sort: field, direction: order, page: 1 });
                    }}
                    empty={
                        <Empty icon={SearchX}>
                            {people.prev_page_url ? (
                                <Link
                                    className="text-link"
                                    href={people.prev_page_url}
                                >
                                    Return to previous page
                                </Link>
                            ) : (
                                'No accounts found. Try another search or clear the filters.'
                            )}
                        </Empty>
                    }
                />
            </Card>
        </>
    );
}
