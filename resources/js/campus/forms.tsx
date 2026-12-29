import { router } from '@inertiajs/react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode, FormEvent } from 'react';
import {
    Dialog,
    DialogContent,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import { grades } from './types';

type Payload = Record<string, string | number | boolean | number[] | File>;

type EditorProps = {
    title: string;
    trigger: ReactNode;
    url: string;
    method?: 'post' | 'put' | 'patch' | 'delete';
    children?: ReactNode;
    submit?: string;
    className?: string;
    data?: () => Payload;
    onOpen?: () => void;
};

export function Editor({
    title,
    trigger,
    url,
    method = 'post',
    children,
    submit = 'Save changes',
    className = 'btn primary',
    data,
    onOpen,
}: EditorProps) {
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [errors, setErrors] = useState<string[]>([]);
    function send(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = event.currentTarget;
        const values: Payload = data
            ? data()
            : Object.fromEntries(new FormData(form));
        form.querySelectorAll<HTMLInputElement>(
            'input[type="checkbox"][name]',
        ).forEach((box) => {
            values[box.name] = box.checked;
        });
        setBusy(true);
        setErrors([]);
        router.visit(url, {
            method,
            data: values,
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => setOpen(false),
            onError: (issues) =>
                setErrors(Object.values(issues).flat().map(String)),
            onFinish: () => setBusy(false),
        });
    }
    return (
        <>
            <button
                className={className}
                type="button"
                aria-label={title}
                title={title}
                onClick={() => {
                    onOpen?.();
                    setErrors([]);
                    setOpen(true);
                }}
            >
                {trigger}
            </button>
            <Dialog
                open={open}
                onOpenChange={(next) => {
                    if (!busy) setOpen(next);
                }}
            >
                <DialogContent className="campus edit-window">
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription className="sr-only">
                        Review the details before confirming.
                    </DialogDescription>
                    <form onSubmit={send}>
                        {children}
                        {errors.length > 0 && (
                            <div className="issue" role="alert">
                                {errors.map((msg, i) => (
                                    <div key={i}>{msg}</div>
                                ))}
                            </div>
                        )}
                        <footer>
                            <button
                                type="button"
                                disabled={busy}
                                className="btn"
                                onClick={() => setOpen(false)}
                            >
                                Cancel
                            </button>
                            <button
                                disabled={busy}
                                className={
                                    'btn ' +
                                    (method === 'delete' ? 'danger' : 'primary')
                                }
                            >
                                {busy ? 'Please wait…' : submit}
                            </button>
                        </footer>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

export function Remove({ url, name }: { url: string; name: string }) {
    return (
        <Editor
            title={'Delete ' + name + '?'}
            url={url}
            method="delete"
            submit="Delete"
            trigger={<Trash2 />}
            className="icon remove"
        >
            <p>This action is permanent.</p>
        </Editor>
    );
}

type RecordEditorProps = {
    resource: string;
    label: string;
    id?: number;
    updateMethod?: 'put' | 'patch';
    secondary?: boolean;
    children: ReactNode;
};

// All create/edit forms use the same request lifecycle and field validation UI.

export function RecordEditor({
    resource,
    label,
    id,
    updateMethod = 'put',
    secondary,
    children,
}: RecordEditorProps) {
    const editing = id !== undefined;
    const title = (editing ? 'Edit ' : 'Add ') + label;
    return (
        <Editor
            title={title}
            trigger={
                editing ? (
                    <Pencil />
                ) : (
                    <>
                        <Plus />
                        {title}
                    </>
                )
            }
            method={editing ? updateMethod : 'post'}
            url={editing ? resource + '/' + id : resource}
            submit={editing ? 'Save changes' : 'Create ' + label}
            className={editing ? 'icon' : secondary ? 'btn' : 'btn primary'}
        >
            {children}
        </Editor>
    );
}

export function Field({
    label,
    name,
    value,
    type = 'text',
    optional = false,
    hint,
}: {
    label: string;
    name: string;
    value?: string | null;
    type?: string;
    optional?: boolean;
    hint?: string;
}) {
    return (
        <label>
            {label}
            <input
                type={type}
                name={name}
                defaultValue={value ?? ''}
                required={!optional}
                autoComplete={type === 'password' ? 'new-password' : 'off'}
            />
            {hint && <small>{hint}</small>}
        </label>
    );
}

export function GradeOptions() {
    return grades.map((grade) => (
        <option key={grade} value={grade}>
            Grade {grade}
        </option>
    ));
}

export function Grade({ grade }: { grade?: number }) {
    return (
        <label>
            Grade
            <select name="grade" defaultValue={grade}>
                <GradeOptions />
            </select>
        </label>
    );
}

export function Empty({ children }: { children: ReactNode }) {
    return <div className="empty">{children}</div>;
}

export function Title({
    title,
    detail,
    children,
}: {
    title: string;
    detail?: string;
    children?: ReactNode;
}) {
    return (
        <div className="heading">
            <div>
                <h1>{title}</h1>
                {detail && <p>{detail}</p>}
            </div>
            <div className="actions">{children}</div>
        </div>
    );
}
