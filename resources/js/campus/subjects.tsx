import { useState } from 'react';
import {
    Empty,
    Field,
    Grade,
    Remove,
    Title,
    RecordEditor,
    GradeOptions,
} from './forms';
import type { Competency, Subject } from './types';

function CompetencyEditor({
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
            <label>
                Learning competency
                <textarea
                    name="description"
                    defaultValue={competency?.description}
                    maxLength={1000}
                    required
                />
            </label>
        </RecordEditor>
    );
}

function SubjectEditor({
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
                <select
                    value={grade}
                    aria-label="Grade filter"
                    onChange={(e) => setGrade(Number(e.target.value))}
                >
                    <option value="0">All grades</option>
                    <GradeOptions />
                </select>
                {admin && <SubjectEditor grade={grade || 1} />}
            </Title>
            <section className="panel">
                {filtered.map((subject) => (
                    <details key={subject.id}>
                        <summary>
                            <strong>{subject.name}</strong> · Grade{' '}
                            {subject.grade}
                            <span>
                                {subject.code} · {subject.competencies.length}{' '}
                                competencies
                            </span>
                        </summary>
                        {admin && (
                            <div className="row">
                                <CompetencyEditor subjectId={subject.id} />
                                <div className="actions">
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
                                                '/competencies/' + competency.id
                                            }
                                        />
                                    </div>
                                )}
                            </div>
                        ))}
                        {!subject.competencies.length && (
                            <Empty>No competencies added yet.</Empty>
                        )}
                    </details>
                ))}
                {!filtered.length && (
                    <Empty>No subjects for this selection.</Empty>
                )}
            </section>
        </>
    );
}
