import { Link, router } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, Search, Upload } from 'lucide-react';
import { useState } from 'react';
import { Editor, Empty, Field, Title, RecordEditor } from './forms';
import type { Directory, Person, Portal } from './types';
import { roles } from './types';

function RoleOptions() {
    return Object.entries(roles).map(([key, label]) => (
        <option key={key} value={key}>
            {label}
        </option>
    ));
}

export function PersonEditor({
    person,
    self = false,
}: {
    person?: Person;
    self?: boolean;
}) {
    return (
        <RecordEditor
            label="person"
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
            <label>
                Role
                <select
                    name="role"
                    defaultValue={person?.role ?? 'student'}
                    disabled={self}
                >
                    <RoleOptions />
                </select>
            </label>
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
                <label className="check">
                    <input
                        name="active"
                        type="checkbox"
                        defaultChecked={person.active}
                    />
                    Account active
                </label>
            )}
        </RecordEditor>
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
    const [search, setSearch] = useState(filters.search ?? '');
    function find(role: string) {
        router.get('/people', { role, search }, { replace: true });
    }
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
                        needs a name, school email, role (student, teacher or
                        admin) and a unique temporary password.
                    </p>
                    <a
                        className="text-link"
                        download="people.csv"
                        href="data:text/csv;charset=utf-8,name%2Cemail%2Crole%2Cpassword%0A"
                    >
                        Download CSV template
                    </a>
                    <label>
                        Choose CSV file
                        <input type="file" accept=".csv" name="file" required />
                    </label>
                    <small>
                        Keep this file private and remove it after importing.
                    </small>
                </Editor>
                <PersonEditor />
            </Title>
            <div className="panel">
                <form
                    className="tools"
                    onSubmit={(e) => {
                        e.preventDefault();
                        find(filters.role ?? '');
                    }}
                >
                    <label className="search">
                        <Search />
                        <input
                            aria-label="Find people"
                            placeholder="Search by name or email"
                            type="search"
                            maxLength={100}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </label>
                    <select
                        aria-label="Filter by role"
                        value={filters.role ?? ''}
                        onChange={(e) => find(e.target.value)}
                    >
                        <option value="">All roles</option>
                        <RoleOptions />
                    </select>
                    <button className="btn">Search</button>
                    {(filters.search || filters.role) && (
                        <Link href="/people" className="text-link">
                            Clear
                        </Link>
                    )}
                </form>
                <div className="scroll">
                    <table>
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Email</th>
                                <th>Role</th>
                                <th>Status</th>
                                <th aria-label="Actions" />
                            </tr>
                        </thead>
                        <tbody>
                            {people.data.map((p) => (
                                <tr key={p.id}>
                                    <td>
                                        <strong>{p.name}</strong>
                                    </td>
                                    <td>{p.email}</td>
                                    <td>{roles[p.role]}</td>
                                    <td>
                                        <span
                                            className={
                                                p.active
                                                    ? 'status'
                                                    : 'status inactive'
                                            }
                                        >
                                            {p.active ? 'Active' : 'Inactive'}
                                        </span>
                                    </td>
                                    <td>
                                        <PersonEditor
                                            person={p}
                                            self={p.id === id}
                                        />
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {!people.data.length && (
                    <Empty>No accounts found. Try a different search.</Empty>
                )}
                <div className="row">
                    <span>
                        {people.from ?? 0}–{people.to ?? 0} of {people.total}
                    </span>
                    <div className="actions">
                        {people.prev_page_url && (
                            <Link className="btn" href={people.prev_page_url}>
                                <ArrowLeft />
                                Previous
                            </Link>
                        )}
                        {people.next_page_url && (
                            <Link className="btn" href={people.next_page_url}>
                                Next
                                <ArrowRight />
                            </Link>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}
