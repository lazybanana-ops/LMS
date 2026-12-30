import { useId } from 'react';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { grades } from './types';

type Choice = { value: string | number; label: string };
type SelectFieldProps = {
    label: string;
    options: Choice[];
    showLabel?: boolean;
    name?: string;
    className?: string;
    disabled?: boolean;
    value?: string | number;
    defaultValue?: string | number;
    onChange?: (value: string) => void;
};

export const gradeOptions = grades.map((grade) => ({
    value: grade,
    label: 'Grade ' + grade,
}));
export const allGrades = [
    { value: 'all', label: 'All grades' },
    ...gradeOptions,
];

export function SelectField({
    label,
    options,
    showLabel,
    name,
    className,
    disabled,
    value,
    defaultValue,
    onChange,
}: SelectFieldProps) {
    const id = useId();
    const control = (
        <Select
            name={name}
            disabled={disabled}
            value={value?.toString()}
            defaultValue={defaultValue?.toString()}
            onValueChange={onChange}
        >
            <SelectTrigger id={id} aria-label={label} className={className}>
                <SelectValue />
            </SelectTrigger>
            <SelectContent
                align="start"
                avoidCollisions
                className="z-[80] max-w-[calc(100vw-2rem)]"
            >
                {options.map((item) => (
                    <SelectItem key={item.value} value={String(item.value)}>
                        {item.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );

    return showLabel ? (
        <div className="select-field">
            <Label htmlFor={id}>{label}</Label>
            {control}
        </div>
    ) : (
        control
    );
}
