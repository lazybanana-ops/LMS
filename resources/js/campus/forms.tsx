import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import type { FormDataConvertible } from '@inertiajs/core';
import { router } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode, FormEvent } from 'react';
import {
    Dialog,
    DialogContent,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import { gradeOptions, SelectField } from './select-field';

type Payload = Record<string, FormDataConvertible>;

type EditorProps = {
    title: string;
    trigger: ReactNode;
    url: string;
    method?: 'post' | 'put' | 'patch' | 'delete';
    children?: ReactNode;
    submit?: string;
    className?: string;
    data?: (fields: FormData) => Payload;
    onOpen?: () => void;
    onSuccess?: () => void;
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
    onSuccess,
}: EditorProps) {
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [errors, setErrors] = useState<string[]>([]);
    function send(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = event.currentTarget;
        const fields = new FormData(form);
        const values: Payload = data
            ? data(fields)
            : Object.fromEntries(fields);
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
            onSuccess: () => {
                setOpen(false);
                onSuccess?.();
            },
            onError: (issues) =>
                setErrors(Object.values(issues).flat().map(String)),
            onFinish: () => setBusy(false),
        });
    }
    return (
        <>
            <Button
                size={className.includes('icon') ? 'icon' : 'default'}
                variant="ghost"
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
            </Button>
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
                            <Button
                                variant="outline"
                                type="button"
                                disabled={busy}
                                className="btn"
                                onClick={() => setOpen(false)}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                variant={
                                    method === 'delete'
                                        ? 'destructive'
                                        : 'default'
                                }
                                disabled={busy}
                                className={
                                    'btn ' +
                                    (method === 'delete' ? 'danger' : 'primary')
                                }
                            >
                                {busy ? 'Please wait…' : submit}
                            </Button>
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
        <Label>
            {label}
            <Input
                type={type}
                name={name}
                defaultValue={value ?? ''}
                required={!optional}
                autoComplete={type === 'password' ? 'new-password' : 'off'}
            />
            {hint && <small>{hint}</small>}
        </Label>
    );
}

export function Grade({ grade }: { grade?: number }) {
    return (
        <SelectField
            label="Grade"
            name="grade"
            showLabel
            defaultValue={grade ?? 1}
            options={gradeOptions}
        />
    );
}

export function Empty({
    icon: Icon,
    children,
}: {
    icon: LucideIcon;
    children: ReactNode;
}) {
    return (
        <div className="empty">
            <Icon aria-hidden />
            <p>{children}</p>
        </div>
    );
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
