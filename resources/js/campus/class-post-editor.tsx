import { Paperclip, Plus } from 'lucide-react';
import { useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Editor } from './forms';
import { blankQuestion, QuestionEditor } from './quiz';
import { SelectField } from './select-field';
import type { Board, ClassOption, SubjectOption } from './types';

export const recipients = {
    both: 'Students and parents',
    students: 'Students only',
    parents: 'Parents only',
};

export function sectionLabel(section: ClassOption) {
    return 'Grade ' + section.grade + ' · ' + section.name;
}

export function subjectChoice(subject: SubjectOption) {
    return {
        value: subject.id,
        label:
            subject.name + ' · Grade ' + subject.grade + ' · ' + subject.code,
    };
}

const editorCopy = {
    announcements: [
        'New announcement',
        'Post announcement',
        'Title',
        'Message',
    ],
    materials: [
        'Add materials',
        'Post materials',
        'Topic',
        'Description (optional)',
    ],
    quizzes: [
        'Create quiz',
        'Publish quiz',
        'Quiz title',
        'Instructions (optional)',
    ],
} as const;

function Attachments({ required }: { required: boolean }) {
    const [names, setNames] = useState<string[]>([]);
    return (
        <Label className="post-files">
            <span className="flex items-center gap-2">
                <Paperclip aria-hidden />
                {required ? 'Topic files' : 'Attachments (optional)'}
            </span>
            <Input
                type="file"
                name="files"
                multiple
                required={required}
                accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.jpg,.jpeg,.png"
                onChange={({ currentTarget }) => {
                    const files = Array.from(currentTarget.files ?? []);
                    currentTarget.setCustomValidity(
                        files.length > 3
                            ? 'Choose up to three files.'
                            : files.some((file) => file.size > 2097152)
                              ? 'Each file must be 2 MB or smaller.'
                              : '',
                    );
                    setNames(files.map((file) => file.name));
                }}
            />
            {names.length > 1 && <small>{names.join(', ')}</small>}
            <small>
                Up to 3 files, 2 MB each. PDF, Word, PowerPoint, Excel, TXT, JPG
                or PNG.
            </small>
        </Label>
    );
}

export function ClassPostEditor({
    board,
    admin,
    subject,
}: {
    board: Board;
    admin: boolean;
    subject?: SubjectOption;
}) {
    const { kind, section, subjects } = board;
    const [subjectId, setSubjectId] = useState('general');
    const chosen =
        subject ?? subjects.find((item) => item.id === Number(subjectId));
    const sections = board.sections.filter(
        (item) => !chosen || item.grade === chosen.grade,
    );
    const grade = board.sections.find((item) => item.id === section)?.grade;
    const options = subjects.filter((item) => !grade || item.grade === grade);
    const [title, submit, heading, body] = editorCopy[kind];
    const initial = section ? 'sections' : admin ? 'school' : 'all';
    const [destination, setDestination] = useState(initial);
    const [selected, setSelected] = useState<number[]>([]);
    const [audience, setAudience] = useState('both');
    const [questions, setQuestions] = useState([blankQuestion()]);
    const destinations = [
        admin
            ? { value: 'school', label: 'Entire school' }
            : {
                  value: 'all',
                  label:
                      (chosen
                          ? 'All my Grade ' + chosen.grade + ' sections'
                          : 'All my sections') +
                      ' (' +
                      sections.length +
                      ')',
              },
        ...(sections.length
            ? [{ value: 'sections', label: 'Choose sections' }]
            : []),
    ];
    return (
        <Editor
            title={title}
            trigger={
                <>
                    <Plus />
                    {title}
                </>
            }
            url={'/' + kind}
            className={subject && kind === 'quizzes' ? 'btn' : 'btn primary'}
            submit={submit}
            onOpen={() => {
                setSubjectId('general');
                setDestination(initial);
                setSelected(section ? [section] : []);
                setAudience('both');
                setQuestions([blankQuestion()]);
            }}
            data={(fields) => ({
                title: fields.get('title'),
                message: fields.get('message'),
                destination,
                ...(chosen && { subject_id: chosen.id }),
                ...(subject && { from_subject: true }),
                ...(destination === 'sections' && { section_ids: selected }),
                ...(kind === 'announcements' && { audience }),
                ...(kind === 'quizzes'
                    ? { questions }
                    : {
                          files: fields
                              .getAll('files')
                              .filter(
                                  (file) => file instanceof File && file.name,
                              ),
                      }),
            })}
        >
            <div className="post-audience">
                {subject ? (
                    <strong>{subjectChoice(subject).label}</strong>
                ) : (
                    options.length > 0 && (
                        <SelectField
                            showLabel
                            label="Subject"
                            options={[
                                ...options.map(subjectChoice),
                                {
                                    value: 'general',
                                    label: 'General class post',
                                },
                            ]}
                            value={subjectId}
                            onChange={(value) => {
                                setSubjectId(value);
                                const next = subjects.find(
                                    (item) => item.id === Number(value),
                                );
                                setSelected(
                                    selected.filter((id) =>
                                        board.sections.some(
                                            (item) =>
                                                item.id === id &&
                                                (!next ||
                                                    item.grade === next.grade),
                                        ),
                                    ),
                                );
                            }}
                        />
                    )
                )}
                <SelectField
                    showLabel
                    label="Post to"
                    value={destination}
                    options={destinations}
                    onChange={setDestination}
                />
                {destination === 'sections' && (
                    <fieldset className="choices">
                        <legend className="sr-only">Choose sections</legend>
                        {sections.map((item) => (
                            <Label key={item.id} className="check">
                                <Checkbox
                                    checked={selected.includes(item.id)}
                                    onCheckedChange={(checked) =>
                                        setSelected(
                                            checked
                                                ? [...selected, item.id]
                                                : selected.filter(
                                                      (id) => id !== item.id,
                                                  ),
                                        )
                                    }
                                />
                                {sectionLabel(item)}
                            </Label>
                        ))}
                    </fieldset>
                )}
                {kind === 'announcements' && (
                    <SelectField
                        showLabel
                        label="Recipients"
                        value={audience}
                        options={Object.entries(recipients).map(
                            ([value, label]) => ({ value, label }),
                        )}
                        onChange={setAudience}
                    />
                )}
                {kind === 'announcements' &&
                    audience !== 'students' &&
                    destination !== 'school' && (
                        <small>
                            Parents receive this through a child enrolled in the
                            selected sections.
                        </small>
                    )}
            </div>
            <Label>
                {heading}
                <Input name="title" required maxLength={150} />
            </Label>
            <Label>
                {body}
                <Textarea
                    name="message"
                    required={kind === 'announcements'}
                    maxLength={5000}
                    rows={3}
                />
            </Label>
            {kind === 'quizzes' ? (
                <QuestionEditor questions={questions} onChange={setQuestions} />
            ) : (
                <Attachments required={kind === 'materials'} />
            )}
        </Editor>
    );
}
