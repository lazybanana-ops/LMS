import { useIsMobile } from '@/hooks/use-mobile';
import { Card } from '@/components/ui/card';
import { Link, router, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    BookOpen,
    CalendarDays,
    GraduationCap,
    Route,
    Unlink,
    UsersRound,
} from 'lucide-react';
import { Empty, Title } from './forms';
import { gradeOptions, SelectField } from './select-field';
import { GoalPath } from './goal-path';
import { SubjectEditor } from './subjects';
import type { Learning, Role, Subject } from './types';

const maps = '/learning-maps';

function StudentPicker({
    learning,
    role,
    subject,
    overview = false,
}: {
    learning: Learning;
    role: 'teacher' | 'parent';
    subject?: number;
    overview?: boolean;
}) {
    const { students = [], student, section } = learning;
    const teaching = role === 'teacher';
    if (!students.length || (!teaching && students.length === 1)) return null;

    return (
        <SelectField
            showLabel
            label={teaching ? 'Student' : 'Child'}
            value={student?.id}
            options={students.map(({ id, name }) => ({
                value: id,
                label: teaching ? name + ' · #' + id : name,
            }))}
            onChange={(studentId) => {
                const query = { student: studentId };
                router.get(
                    overview ? '/dashboard' : maps,
                    teaching
                        ? { ...query, section: section?.id, subject }
                        : query,
                );
            }}
        />
    );
}

function SubjectList({
    learning,
    role,
    active,
}: {
    learning: Learning;
    role: Role;
    active?: Subject;
}) {
    const { subjects, progress, student, grade, section } = learning;
    const mobile = useIsMobile();
    const filters =
        role === 'admin'
            ? { grade }
            : role === 'teacher'
              ? { section: section?.id, student: student?.id }
              : role === 'parent'
                ? { student: student?.id }
                : {};

    if (active && mobile) {
        return (
            <SelectField
                label="Subject"
                showLabel
                value={active.id}
                options={subjects.map(({ id, name }) => ({
                    value: id,
                    label: name,
                }))}
                onChange={(subject) =>
                    router.get(
                        maps,
                        { ...filters, subject },
                        { preserveScroll: true },
                    )
                }
            />
        );
    }

    return (
        <Card className="panel map-subjects">
            <header>
                <h2>{active ? 'Subjects' : 'Learning progress'}</h2>
            </header>
            {subjects.map((subject) => {
                const goals = subject.competencies;
                const done = goals.filter(
                    (goal) => progress[goal.id] === 'mastered',
                ).length;
                const count =
                    goals.length === 1 ? '1 goal' : goals.length + ' goals';
                return (
                    <Link
                        className="map-subject"
                        key={subject.id}
                        href={maps}
                        data={{ ...filters, subject: subject.id }}
                        aria-current={
                            active?.id === subject.id ? 'page' : undefined
                        }
                        preserveScroll={!!active}
                    >
                        <div>
                            <strong>{subject.name}</strong>
                            <small>
                                {!goals.length ? (
                                    <span className="empty-inline">
                                        <Route aria-hidden />
                                        No goals yet
                                    </span>
                                ) : student ? (
                                    done + ' of ' + count + ' mastered'
                                ) : (
                                    count
                                )}
                            </small>
                        </div>
                        <ArrowRight aria-hidden />
                    </Link>
                );
            })}
            {!subjects.length && (
                <Empty icon={BookOpen}>
                    No subjects have been added for this grade.
                </Empty>
            )}
        </Card>
    );
}

function ClassDetails({ learning }: { learning: Learning }) {
    const { section, teachers = [], year } = learning;
    if (!section)
        return (
            <Empty icon={GraduationCap}>
                No section assigned for the current school year. Contact the
                school office for help.
            </Empty>
        );

    return (
        <Card className="class-details">
            <GraduationCap aria-hidden />
            <h2>
                Grade {section.grade} · {section.name}
            </h2>
            <p>School year {year?.name}</p>
            <div>
                <UsersRound aria-hidden />{' '}
                {teachers.join(', ') || 'No teacher assigned yet'}
            </div>
        </Card>
    );
}

export function FamilyOverview({ learning }: { learning: Learning }) {
    const { student, section } = learning;
    if (!student)
        return (
            <Empty icon={Unlink}>
                No children are linked to your account. Ask the school office to
                link your child.
            </Empty>
        );

    return (
        <>
            <section className="map-context">
                <h2>{student.name}</h2>
                <StudentPicker role="parent" learning={learning} overview />
            </section>
            <div className="learning-layout family-overview">
                <ClassDetails learning={learning} />
                {section && <SubjectList learning={learning} role="parent" />}
            </div>
        </>
    );
}

function MapFilters({
    learning,
    role,
    active,
}: {
    learning: Learning;
    role: Role;
    active?: Subject;
}) {
    const { sections = [], section, grade } = learning;
    if (role === 'admin')
        return (
            <SelectField
                showLabel
                label="Grade"
                value={grade}
                options={gradeOptions}
                onChange={(value) => router.get(maps, { grade: value })}
            />
        );

    return (
        <>
            {role === 'teacher' && !!sections.length && (
                <SelectField
                    showLabel
                    label="Section"
                    value={section?.id}
                    options={sections.map((room) => ({
                        value: room.id,
                        label: 'Grade ' + room.grade + ' · ' + room.name,
                    }))}
                    onChange={(value) => router.get(maps, { section: value })}
                />
            )}
            {(role === 'parent' || role === 'teacher') && (
                <StudentPicker
                    role={role}
                    learning={learning}
                    subject={active?.id}
                />
            )}
        </>
    );
}

export function LearningMaps({
    learning,
    role,
}: {
    learning: Learning;
    role: Role;
}) {
    const { subjects, student, grade, section, year, periods } = learning;
    const { url } = usePage();
    const requested = Number(
        new URLSearchParams(url.split('?')[1]).get('subject'),
    );
    const active =
        subjects.find(({ id }) => id === requested) ??
        subjects.find(({ competencies }) => competencies.length) ??
        subjects[0];
    const admin = role === 'admin';
    const description = admin
        ? 'Order learning goals and assign them to grading periods.'
        : [
              student?.name,
              section && 'Grade ' + section.grade + ' · ' + section.name,
              year?.name,
          ]
              .filter(Boolean)
              .join(' · ');

    return (
        <div className="maps">
            <Title title="Learning maps" detail={description}>
                <MapFilters learning={learning} role={role} active={active} />
            </Title>
            {admin && !periods.length && (
                <p className="map-note">
                    <CalendarDays aria-hidden />
                    <Link href="/academic-years" className="text-link">
                        Set up the current year and grading periods
                    </Link>{' '}
                    to schedule goals.
                </p>
            )}
            {role === 'teacher' && section && !student && (
                <p className="map-note">
                    <UsersRound aria-hidden />
                    No active students in this section. You can still review the
                    curriculum.
                </p>
            )}
            {!admin && !section ? (
                <Empty
                    icon={
                        role === 'parent' && !student ? Unlink : GraduationCap
                    }
                >
                    {role === 'parent' && !student
                        ? 'Ask the school office to link your child.'
                        : 'No section assigned for the current school year.'}
                </Empty>
            ) : !active ? (
                <Card className="panel map-start">
                    <BookOpen aria-hidden />
                    <h2>No subjects for Grade {grade ?? section?.grade} yet</h2>
                    {admin && <SubjectEditor grade={grade} />}
                </Card>
            ) : (
                <div className="learning-layout">
                    <SubjectList
                        learning={learning}
                        role={role}
                        active={active}
                    />
                    <GoalPath
                        key={active.id}
                        subject={active}
                        learning={learning}
                        role={role}
                    />
                </div>
            )}
        </div>
    );
}
