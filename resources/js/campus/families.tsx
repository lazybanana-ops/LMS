import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Link } from '@inertiajs/react';
import { ArrowLeft, Link2, SearchX, Unlink, UserRoundX } from 'lucide-react';
import { Editor, Empty, Title } from './forms';
import { DirectoryPagination, DirectorySearch } from './people';
import type { Directory, Person } from './types';

export type FamilyDirectory = {
    parent: Person;
    children: Directory;
    candidates: Directory | null;
    search: string;
};

function Account({ person }: { person: Person }) {
    return (
        <span className="block wrap-anywhere">
            <strong>{person.name}</strong>
            {!person.active && ' (inactive)'}
            <small>{person.email}</small>
        </span>
    );
}

function StudentList({
    parent,
    students,
    linked,
    empty,
}: {
    parent: Person;
    students: Directory;
    linked: boolean;
    empty: string;
}) {
    const url = `/people/${parent.id}/children`;
    const action = linked ? 'Unlink' : 'Link';
    return (
        <>
            {students.data.map((student) => (
                <div key={student.id} className="row">
                    <Account person={student} />
                    <Editor
                        title={`${action} ${student.name}?`}
                        className="btn"
                        trigger={
                            linked ? (
                                <>
                                    <Unlink /> Unlink
                                </>
                            ) : (
                                <>
                                    <Link2 /> Link
                                </>
                            )
                        }
                        url={linked ? `${url}/${student.id}` : url}
                        method={linked ? 'delete' : 'post'}
                        submit={action + ' student'}
                    >
                        {!linked && (
                            <Input
                                name="student_id"
                                type="hidden"
                                value={student.id}
                            />
                        )}
                        <p>
                            {linked
                                ? 'This parent will lose access to the student’s portal information. Both accounts will stay in place.'
                                : 'Confirm that this parent is authorized to see this student’s school information.'}
                        </p>
                        <div>
                            <h3>Parent</h3>
                            <Account person={parent} />
                        </div>
                        <div>
                            <h3>Student</h3>
                            <Account person={student} />
                        </div>
                    </Editor>
                </div>
            ))}
            {!students.data.length && (
                <Empty icon={linked ? Unlink : SearchX}>
                    {students.prev_page_url
                        ? 'No more students on this page.'
                        : empty}
                </Empty>
            )}
            {(students.next_page_url || students.prev_page_url) && (
                <DirectoryPagination people={students} />
            )}
        </>
    );
}

export function Families({ family }: { family: FamilyDirectory }) {
    const { parent, children, candidates, search } = family;
    return (
        <>
            <Link href="/people?role=parent" className="text-link">
                <ArrowLeft />
                All parents
            </Link>
            <Title title={parent.name} detail={parent.email} />
            <Card className="panel">
                <header>
                    <h2>Linked children ({children.total})</h2>
                </header>
                <StudentList
                    parent={parent}
                    students={children}
                    linked
                    empty="No children linked to this parent."
                />
            </Card>
            {candidates ? (
                <Card className="panel">
                    <header>
                        <h2>Link a student</h2>
                    </header>
                    <DirectorySearch
                        url={`/people/${parent.id}/children`}
                        initialSearch={search}
                    />
                    <StudentList
                        parent={parent}
                        students={candidates}
                        linked={false}
                        empty={
                            search
                                ? 'No available students found. Try another name or email.'
                                : 'No other active students are available.'
                        }
                    />
                </Card>
            ) : (
                <Empty icon={UserRoundX}>
                    Reactivate this parent in People before linking another
                    student.
                </Empty>
            )}
        </>
    );
}
