import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Link } from '@inertiajs/react';
import { ArrowLeft, Users } from 'lucide-react';
import { useState } from 'react';
import { Editor, Empty, Title } from './forms';
import type { Person, Roster } from './types';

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
                <p>No matching accounts. Add accounts in People.</p>
            )}
        </Editor>
    );
}

export function ClassList({
    section,
    candidates,
}: {
    section: Roster;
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
            {(
                [
                    ['Teachers', section.teachers],
                    ['Students', section.students],
                ] as const
            ).map(
                ([title, group]) =>
                    group && (
                        <Card className="panel" key={title}>
                            <header>
                                <h2>
                                    {title} ({group.length})
                                </h2>
                            </header>
                            {group.map((p) => (
                                <div key={p.id} className="row">
                                    <strong>{p.name}</strong>
                                    {!p.active && (
                                        <Badge className="status inactive">
                                            Inactive
                                        </Badge>
                                    )}
                                </div>
                            ))}
                            {!group.length && (
                                <Empty>
                                    No {title.toLowerCase()} assigned yet.
                                </Empty>
                            )}
                        </Card>
                    ),
            )}
        </>
    );
}
