import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
    ArrowLeft,
    ArrowRight,
    BookOpen,
    Calculator,
    FlaskConical,
    Languages,
    Notebook,
    Target,
    MessagesSquare,
} from 'lucide-react';
import { PostList } from './class-board';
import { ClassPostEditor, sectionLabel } from './class-post-editor';
import { SubjectForum } from './subject-forum';
import { allGrades, SelectField } from './select-field';
import { Link, router, useRemember } from '@inertiajs/react';
import { Empty, Field, Grade, Remove, Title, RecordEditor } from './forms';
import { teacherNames } from './types';
import type {
    Competency,
    Section,
    Subject,
    SubjectSummary,
    Role,
    PostFeed,
    Forum,
} from './types';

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

function subjectIcon(name: string) {
    if (/math|arithmetic|algebra/i.test(name)) return Calculator;
    if (/science|biology|physics|chemistry/i.test(name)) return FlaskConical;
    if (/english|reading|literature/i.test(name)) return BookOpen;
    if (/language|filipino|spanish/i.test(name)) return Languages;
    return Notebook;
}

export function Subjects({
    subjects,
    admin,
}: {
    subjects: SubjectSummary[];
    admin: boolean;
}) {
    const [grade, setGrade] = useRemember(0, 'subjects.grade');
    const visible = subjects.filter(
        (subject) => !grade || subject.grade === grade,
    );
    const grades = [...new Set(visible.map((subject) => subject.grade))];
    const multipleGrades = subjects.some(
        (item) => item.grade !== subjects[0]?.grade,
    );
    return (
        <>
            <Title
                title="Subjects"
                detail="Open a subject to find materials, take quizzes and join the class forum."
            >
                {(admin || multipleGrades) && (
                    <SelectField
                        label="Grade filter"
                        value={grade || 'all'}
                        options={allGrades}
                        onChange={(value) =>
                            setGrade(value === 'all' ? 0 : Number(value))
                        }
                    />
                )}
                {admin && <SubjectEditor grade={grade || 1} />}
            </Title>
            {grades.map((level) => (
                <section key={level} className="subject-grade">
                    <h2>Grade {level}</h2>
                    <ul className="subject-grid">
                        {visible
                            .filter((item) => item.grade === level)
                            .map((subject) => {
                                const Icon = subjectIcon(subject.name);
                                const path = '/subjects/' + subject.id;
                                return (
                                    <li key={subject.id}>
                                        <Card className="panel subject-card">
                                            <Link
                                                className="subject-open"
                                                href={path}
                                            >
                                                <div className="subject-name">
                                                    <Icon aria-hidden />
                                                    <h3>{subject.name}</h3>
                                                    <ArrowRight aria-hidden />
                                                </div>
                                                <small>{subject.code}</small>
                                                <div className="subject-counts">
                                                    <span>
                                                        <strong>
                                                            {subject.materials}
                                                        </strong>{' '}
                                                        {subject.materials === 1
                                                            ? 'material'
                                                            : 'materials'}
                                                    </span>
                                                    <span>
                                                        <strong>
                                                            {subject.quizzes}
                                                        </strong>{' '}
                                                        {subject.quizzes === 1
                                                            ? 'quiz'
                                                            : 'quizzes'}
                                                    </span>
                                                </div>
                                            </Link>
                                            <Link
                                                className="subject-forum-link"
                                                href={path}
                                                data={{ view: 'forum' }}
                                                aria-label={
                                                    subject.name +
                                                    ' open forum, ' +
                                                    subject.discussions +
                                                    ' discussions'
                                                }
                                            >
                                                <MessagesSquare aria-hidden />
                                                Open forum
                                                <span>
                                                    {subject.discussions}{' '}
                                                    {subject.discussions === 1
                                                        ? 'discussion'
                                                        : 'discussions'}
                                                </span>
                                            </Link>
                                        </Card>
                                    </li>
                                );
                            })}
                    </ul>
                </section>
            ))}
            {!visible.length && (
                <Empty icon={BookOpen}>No subjects for this selection.</Empty>
            )}
        </>
    );
}

export function SubjectPage({
    subject,
    sections,
    role,
    timeZone,
    section,
    work,
    forum,
}: {
    subject: Subject;
    sections: Section[];
    role: Role;
    timeZone: string;
    section: number | null;
    work?: PostFeed | null;
    forum?: Forum | null;
}) {
    const admin = role === 'admin';
    const path = '/subjects/' + subject.id;
    const active = work ? 'work' : forum ? 'forum' : 'details';
    const filters = section ? { section } : {};
    const tabs = {
        work: 'Materials & quizzes',
        forum: 'Open forum',
        details: 'Details',
    };
    return (
        <section className="class-board subject-page">
            <Link href="/subjects" className="text-link">
                <ArrowLeft aria-hidden />
                All subjects
            </Link>
            <Title
                title={subject.name}
                detail={[
                    'Grade ' + subject.grade,
                    subject.code,
                    sections.length === 1 ? sections[0].name : null,
                ]
                    .filter(Boolean)
                    .join(' · ')}
            >
                {sections.length > 1 && active !== 'details' && (
                    <SelectField
                        label="Section"
                        value={section ?? 'all'}
                        options={[
                            { value: 'all', label: 'All sections' },
                            ...sections.map((item) => ({
                                value: item.id,
                                label: sectionLabel(item),
                            })),
                        ]}
                        onChange={(value) =>
                            router.get(path, {
                                view: active,
                                ...(value === 'all' ? {} : { section: value }),
                            })
                        }
                    />
                )}
                {work &&
                    role === 'teacher' &&
                    (['materials', 'quizzes'] as const).map((kind) => (
                        <ClassPostEditor
                            key={kind}
                            board={{ ...work, kind }}
                            subject={subject}
                            admin={false}
                        />
                    ))}
            </Title>
            <nav className="subject-nav" aria-label="Subject">
                {Object.entries(tabs).map(([view, label]) => (
                    <Link
                        key={view}
                        href={path}
                        data={{ ...filters, view }}
                        aria-current={active === view ? 'page' : undefined}
                    >
                        {label}
                    </Link>
                ))}
            </nav>
            {work ? (
                <PostList
                    feed={work}
                    kind="work"
                    role={role}
                    timeZone={timeZone}
                    clearUrl={path}
                />
            ) : forum ? (
                <SubjectForum
                    subjectName={subject.name}
                    forum={forum}
                    sections={sections}
                    section={section}
                    role={role}
                    timeZone={timeZone}
                    path={path}
                />
            ) : (
                <>
                    <Card className="panel">
                        <header>
                            <h2>Sections and teachers</h2>
                        </header>
                        <SubjectSections
                            grade={subject.grade}
                            sections={sections}
                            admin={admin}
                        />
                    </Card>
                    <Card className="panel">
                        <header>
                            <h2>Learning competencies</h2>
                            {!admin && (
                                <Link
                                    className="text-link"
                                    href="/learning-maps"
                                    data={{
                                        subject: subject.id,
                                        section: section ?? sections[0]?.id,
                                    }}
                                >
                                    Learning map
                                </Link>
                            )}
                        </header>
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
                                                '/competencies/' + competency.id
                                            }
                                        />
                                    </div>
                                )}
                            </div>
                        ))}
                        {!subject.competencies.length && (
                            <Empty icon={Target}>
                                No competencies added yet.
                            </Empty>
                        )}
                    </Card>
                </>
            )}
        </section>
    );
}

function SubjectSections({
    grade,
    sections,
    admin,
}: {
    grade: number;
    sections: Section[];
    admin: boolean;
}) {
    const classes = sections.filter((section) => section.grade === grade);
    if (!classes.length) {
        return (
            <div className="row">
                No current sections for Grade {grade}.
                {admin && (
                    <Link
                        className="text-link"
                        href={'/sections?grade=' + grade}
                    >
                        View sections
                    </Link>
                )}
            </div>
        );
    }

    return classes.map((section) => (
        <div className="row" key={section.id}>
            <span>
                <strong>{section.name}</strong> · {teacherNames(section)}
                <small>
                    {section.students_count}{' '}
                    {section.students_count === 1 ? 'student' : 'students'} this
                    year
                </small>
            </span>
            <Link className="text-link" href={'/sections/' + section.id}>
                {admin ? 'Manage roster' : 'View section'}
            </Link>
        </div>
    ));
}
