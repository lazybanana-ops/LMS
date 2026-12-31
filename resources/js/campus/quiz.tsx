import { Check, CheckCircle2, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Editor } from './forms';
import type { Quiz } from './types';

export type Question = {
    prompt: string;
    choices: string[];
    answer: number | null;
};

export function blankQuestion(): Question {
    return { prompt: '', choices: ['', ''], answer: null };
}

export function QuestionEditor({
    questions,
    onChange,
}: {
    questions: Question[];
    onChange: (questions: Question[]) => void;
}) {
    function update(index: number, change: Partial<Question>) {
        onChange(
            questions.map((item, i) =>
                i === index ? { ...item, ...change } : item,
            ),
        );
    }
    return (
        <div className="quiz-fields">
            <p>
                Add two to four choices. Select the circle beside the correct
                answer.
            </p>
            {questions.map(({ prompt, choices, answer }, i) => (
                <fieldset key={i}>
                    <legend>Question {i + 1}</legend>
                    <div className="quiz-line">
                        <Textarea
                            rows={1}
                            required
                            maxLength={500}
                            aria-label={'Question ' + (i + 1)}
                            placeholder="Type your question"
                            value={prompt}
                            onChange={(event) =>
                                update(i, { prompt: event.target.value })
                            }
                        />
                        {questions.length > 1 && (
                            <Button
                                type="button"
                                className="icon remove"
                                variant="ghost"
                                size="icon"
                                aria-label={'Delete question ' + (i + 1)}
                                onClick={() =>
                                    onChange(
                                        questions.filter(
                                            (_, index) => index !== i,
                                        ),
                                    )
                                }
                            >
                                <Trash2 />
                            </Button>
                        )}
                    </div>
                    {choices.map((choice, j) => (
                        <div className="quiz-line" key={j}>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="quiz-correct"
                                aria-label={
                                    'Mark choice ' + (j + 1) + ' correct'
                                }
                                aria-pressed={answer === j}
                                onClick={() => update(i, { answer: j })}
                            >
                                {answer === j && <Check />}
                            </Button>
                            <Input
                                required
                                maxLength={200}
                                aria-label={'Choice ' + (j + 1)}
                                placeholder={'Choice ' + (j + 1)}
                                value={choice}
                                onChange={(event) =>
                                    update(i, {
                                        choices: choices.with(
                                            j,
                                            event.target.value,
                                        ),
                                    })
                                }
                            />
                            {choices.length > 2 && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="icon remove"
                                    size="icon"
                                    aria-label={'Remove choice ' + (j + 1)}
                                    onClick={() =>
                                        update(i, {
                                            choices: choices.filter(
                                                (_, index) => index !== j,
                                            ),
                                            answer:
                                                answer === j || answer === null
                                                    ? null
                                                    : answer > j
                                                      ? answer - 1
                                                      : answer,
                                        })
                                    }
                                >
                                    <X />
                                </Button>
                            )}
                        </div>
                    ))}
                    {choices.length < 4 && (
                        <Button
                            type="button"
                            variant="link"
                            className="text-link px-0"
                            onClick={() =>
                                update(i, { choices: [...choices, ''] })
                            }
                        >
                            <Plus />
                            Add choice
                        </Button>
                    )}
                </fieldset>
            ))}
            {questions.length < 20 && (
                <Button
                    type="button"
                    className="btn"
                    variant="outline"
                    onClick={() => onChange([...questions, blankQuestion()])}
                >
                    <Plus />
                    Add question
                </Button>
            )}
        </div>
    );
}

export function QuizActions({
    id,
    title,
    quiz,
    sectionName,
}: {
    id: number;
    title: string;
    quiz: Quiz;
    sectionName: (id: number) => string;
}) {
    const [answers, setAnswers] = useState<(number | null)[]>([]);
    const { questions, score, count, results } = quiz;
    return (
        <div className="quiz-actions">
            <span>
                {count} {count === 1 ? 'question' : 'questions'}
            </span>
            {score !== null && (
                <strong className="quiz-score">
                    <CheckCircle2 />
                    Your score {score} / {count}
                </strong>
            )}
            {questions.length > 0 && (
                <Editor
                    title={'Take quiz · ' + title}
                    trigger="Take quiz"
                    submit="Submit answers"
                    url={'/quizzes/' + id + '/submit'}
                    onOpen={() => setAnswers(questions.map(() => null))}
                    data={() => ({ answers })}
                >
                    <div className="quiz-fields">
                        <p>
                            You have one attempt. Check your answers before
                            submitting.
                        </p>
                        {questions.map(({ prompt, choices }, i) => (
                            <fieldset key={i}>
                                <legend>
                                    {i + 1}. {prompt}
                                </legend>
                                {choices.map((choice, j) => (
                                    <Label
                                        key={j}
                                        className="check quiz-option"
                                    >
                                        <input
                                            type="radio"
                                            name={'answer-' + i}
                                            required
                                            checked={answers[i] === j}
                                            onChange={() =>
                                                setAnswers(answers.with(i, j))
                                            }
                                        />
                                        {choice}
                                    </Label>
                                ))}
                            </fieldset>
                        ))}
                    </div>
                </Editor>
            )}
            {results &&
                (results.length ? (
                    <details>
                        <summary>View results ({results.length})</summary>
                        <ul>
                            {results.map((row, i) => (
                                <li key={i}>
                                    <span>
                                        {row.name}
                                        <small>
                                            {sectionName(row.section_id)}
                                        </small>
                                    </span>
                                    <strong>
                                        {row.score} / {count}
                                    </strong>
                                </li>
                            ))}
                        </ul>
                    </details>
                ) : (
                    <span>No submissions yet</span>
                ))}
        </div>
    );
}
