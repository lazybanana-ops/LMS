import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { SelectField } from './select-field';
import { router } from '@inertiajs/react';
import { ArrowDown, ArrowUp, Award, Check, Flag, Route } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { CompetencyEditor } from './subjects';
import type { Competency, Learning, Role, Subject } from './types';
import { range, stages } from './types';

type PathProps = { learning: Learning; subject: Subject; role: Role };
type Save = (
    url: string,
    values: Record<string, number | number[] | string | null>,
) => void;

// A goal has one place in a subject and an optional period for each school year.
function groupGoals({ periods, schedule }: Learning, goals: Competency[]) {
    const groups = [...periods, null].map((period) => ({
        period,
        goals: goals.filter(
            ({ id }) => (schedule[id] ?? null) === (period?.id ?? null),
        ),
    }));
    return groups.filter((group) => group.goals.length);
}

function GoalControls({
    learning,
    subject,
    role,
    goal,
    previous,
    next,
    save,
}: PathProps & {
    goal: Competency;
    previous?: Competency;
    next?: Competency;
    save: Save;
}) {
    const { student, section, periods, year, schedule, progress } = learning;
    const stage = progress[goal.id] ?? 'not_started';

    function swap(neighbor: Competency) {
        const ids = subject.competencies.map(({ id }) => id);
        const from = ids.indexOf(goal.id);
        const to = ids.indexOf(neighbor.id);
        [ids[from], ids[to]] = [ids[to], ids[from]];
        save('/subjects/' + subject.id + '/sequence', { competency_ids: ids });
    }

    if (role === 'admin')
        return (
            <div className="goal-actions">
                {year && periods.length > 0 && (
                    <SelectField
                        value={schedule[goal.id] ?? 'none'}
                        label={'Grading period for ' + goal.description}
                        options={[
                            { value: 'none', label: 'Unscheduled' },
                            ...periods.map((period) => ({
                                value: period.id,
                                label: period.name,
                            })),
                        ]}
                        onChange={(period) =>
                            save('/competencies/' + goal.id + '/period', {
                                academic_year_id: year.id,
                                grading_period_id:
                                    period === 'none' ? null : period,
                            })
                        }
                    />
                )}
                <Button
                    variant="ghost"
                    size="icon"
                    className="icon"
                    type="button"
                    disabled={!previous}
                    title="Move up"
                    aria-label={'Move up ' + goal.description}
                    onClick={() => previous && swap(previous)}
                >
                    <ArrowUp />
                </Button>
                <Button
                    variant="ghost"
                    size="icon"
                    className="icon"
                    type="button"
                    disabled={!next}
                    title="Move down"
                    aria-label={'Move down ' + goal.description}
                    onClick={() => next && swap(next)}
                >
                    <ArrowDown />
                </Button>
                <CompetencyEditor subjectId={subject.id} competency={goal} />
            </div>
        );
    if (!student || !section) return null;

    if (role === 'teacher')
        return (
            <SelectField
                className="goal-status"
                value={stage}
                label={'Progress for ' + goal.description}
                options={Object.entries(stages).map(([value, label]) => ({
                    value,
                    label,
                }))}
                onChange={(status) =>
                    save('/learning-maps/progress', {
                        section_id: section.id,
                        student_id: student.id,
                        competency_id: goal.id,
                        status,
                    })
                }
            />
        );
    return <span className="stage-name">{stages[stage]}</span>;
}

export function GoalPath(props: PathProps) {
    const { subject, learning, role } = props;
    const { progress, student } = learning;
    const [busy, setBusy] = useState(false);
    const groups = groupGoals(learning, subject.competencies);
    const ordered = groups.flatMap((group) => group.goals);
    const stepNumbers = new Map(
        ordered.map((goal, index) => [goal.id, index + 1]),
    );
    const done = ordered.filter(({ id }) => progress[id] === 'mastered').length;
    const nextGoal = ordered.find(({ id }) => progress[id] !== 'mastered');
    const complete = done > 0 && done === ordered.length;
    const showProgress = student && ordered.length > 0;

    const save: Save = (url, values) => {
        setBusy(true);
        router.patch(url, values, {
            preserveScroll: true,
            onError: (issues) => toast.error(String(Object.values(issues)[0])),
            onFinish: () => setBusy(false),
        });
    };

    return (
        <Card className="panel goal-path">
            <header>
                <div>
                    <h2>{subject.name}</h2>
                    <p>
                        {subject.code} · Grade {subject.grade}
                        {learning.year && ' · ' + learning.year.name}
                    </p>
                </div>
                {role === 'admin' && !!ordered.length && (
                    <CompetencyEditor subjectId={subject.id} />
                )}
                {showProgress && (
                    <div className="goal-score" aria-live="polite">
                        {complete ? (
                            <Award aria-hidden />
                        ) : (
                            <Flag aria-hidden />
                        )}
                        {complete
                            ? subject.name + ' champion'
                            : done + ' of ' + ordered.length + ' mastered'}
                        <Badge title="10 XP for each mastered goal">
                            {done * 10} XP
                        </Badge>
                    </div>
                )}
            </header>
            {!ordered.length && (
                <div className="map-start">
                    <Route aria-hidden />
                    <h3>
                        {role === 'admin'
                            ? 'Plan your first learning goal'
                            : 'No goals yet'}
                    </h3>
                    {role === 'admin' ? (
                        <>
                            <p>
                                Add a competency for {subject.name}, then choose
                                when to teach it.
                            </p>
                            <CompetencyEditor subjectId={subject.id} />
                        </>
                    ) : (
                        <p>
                            The school hasn’t added learning goals for this
                            subject yet.
                        </p>
                    )}
                </div>
            )}
            <fieldset
                disabled={busy}
                aria-label={subject.name + ' learning goals'}
                aria-busy={busy}
            >
                {groups.map(({ period, goals }) => (
                    <section
                        key={period?.id ?? 'unscheduled'}
                        className="goal-period"
                    >
                        <div>
                            <h3>
                                {period?.name ??
                                    (learning.periods.length
                                        ? 'Unscheduled'
                                        : 'Learning goals')}
                            </h3>
                            {period && <small>{range(period)}</small>}
                        </div>
                        <ol>
                            {goals.map((goal, index) => {
                                const stage =
                                    progress[goal.id] ?? 'not_started';
                                const current = student && nextGoal === goal;
                                return (
                                    <li
                                        key={goal.id}
                                        data-stage={stage}
                                        aria-current={
                                            current ? 'step' : undefined
                                        }
                                    >
                                        <span className="step-number">
                                            {stage === 'mastered' ? (
                                                <Check />
                                            ) : (
                                                stepNumbers.get(goal.id)
                                            )}
                                        </span>
                                        <div className="step-label">
                                            {goal.description}
                                            {current && (
                                                <small>Next goal</small>
                                            )}
                                        </div>
                                        <GoalControls
                                            {...props}
                                            goal={goal}
                                            previous={goals[index - 1]}
                                            next={goals[index + 1]}
                                            save={save}
                                        />
                                    </li>
                                );
                            })}
                        </ol>
                    </section>
                ))}
            </fieldset>
        </Card>
    );
}
