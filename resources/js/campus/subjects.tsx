import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { ChevronDown } from 'lucide-react';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { allGrades, SelectField } from './select-field';
import { Link } from '@inertiajs/react';
import { useState } from 'react';
import { Empty, Field, Grade, Remove, Title, RecordEditor } from './forms';
import type { Competency, Subject } from './types';

export function CompetencyEditor({
    subjectId,
    competency,
}: {
    subjectId: number;
    competency?: Competency;
}) {
    return (
        <RecordEditor
            label="competency"
            resource="/competencies"
            id={competency?.id}
            secondary
        >
            <input type="hidden" name="subject_id" value={subjectId} />
            <Label>
                Learning competency
                <Textarea
                    name="description"
                    defaultValue={competency?.description}
                    maxLength={1000}
                    required
                />
            </Label>
        </RecordEditor>
    );
}

export function SubjectEditor({
    subject,
    grade,
}: {
    subject?: Subject;
    grade?: number;
}) {
    return (
        <RecordEditor label="subject" resource="/subjects" id={subject?.id}>
            <Field label="Subject name" name="name" value={subject?.name} />
            <Field label="Subject code" name="code" value={subject?.code} />
            <Grade grade={subject?.grade ?? grade} />
        </RecordEditor>
    );
}

export function Subjects({
    subjects,
    admin,
}: {
    subjects: Subject[];
    admin: boolean;
}) {
    const [grade, setGrade] = useState(0);
    const filtered = subjects.filter(
        (subject) => !grade || subject.grade === grade,
    );
    return (
        <>
            <Title
                title="Subjects"
                detail="Subjects and learning competencies by grade."
            >
                <SelectField
                    label="Grade filter"
                    value={grade || 'all'}
                    options={allGrades}
                    onChange={(value) =>
                        setGrade(value === 'all' ? 0 : Number(value))
                    }
                />
                {admin && <SubjectEditor grade={grade || 1} />}
            </Title>
            <Card className="panel">
                {filtered.map((subject) => (
                    <Collapsible key={subject.id}>
                        <CollapsibleTrigger className="subject-trigger">
                            <ChevronDown aria-hidden />
                            <span>
                                <strong>{subject.name}</strong> · Grade{' '}
                                {subject.grade}
                            </span>
                            <small>
                                {subject.code} · {subject.competencies.length}{' '}
                                competencies
                            </small>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                            {admin && (
                                <div className="row">
                                    <CompetencyEditor subjectId={subject.id} />
                                    <div className="actions">
                                        <Link
                                            className="text-link"
                                            href={`/learning-maps?grade=${subject.grade}&subject=${subject.id}`}
                                        >
                                            Learning map
                                        </Link>
                                        <SubjectEditor subject={subject} />
                                        <Remove
                                            name={subject.name}
                                            url={'/subjects/' + subject.id}
                                        />
                                    </div>
                                </div>
                            )}
                            {subject.competencies.map((competency) => (
                                <div key={competency.id} className="row">
                                    <span>{competency.description}</span>
                                    {admin && (
                                        <div className="actions">
                                            <CompetencyEditor
                                                subjectId={subject.id}
                                                competency={competency}
                                            />
                                            <Remove
                                                name="competency"
                                                url={
                                                    '/competencies/' +
                                                    competency.id
                                                }
                                            />
                                        </div>
                                    )}
                                </div>
                            ))}
                            {!subject.competencies.length && (
                                <Empty>No competencies added yet.</Empty>
                            )}
                        </CollapsibleContent>
                    </Collapsible>
                ))}
                {!filtered.length && (
                    <Empty>No subjects for this selection.</Empty>
                )}
            </Card>
        </>
    );
}
