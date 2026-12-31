import { Monitor, Moon, Sun } from 'lucide-react';
import type { HTMLAttributes } from 'react';
import { Button } from '@/components/ui/button';
import { useAppearance } from '@/hooks/use-appearance';
import { cn } from '@/lib/utils';

const appearances = [
    { value: 'light', icon: Sun, label: 'Light' },
    { value: 'dark', icon: Moon, label: 'Dark' },
    { value: 'system', icon: Monitor, label: 'System' },
] as const;

export default function AppearanceToggleTab({
    className,
    ...props
}: HTMLAttributes<HTMLDivElement>) {
    const { appearance, updateAppearance } = useAppearance();

    return (
        <div
            role="group"
            aria-label="Appearance"
            className={cn('appearance-options', className)}
            {...props}
        >
            {appearances.map(({ value, icon: Icon, label }) => (
                <Button
                    key={value}
                    type="button"
                    variant="ghost"
                    aria-pressed={appearance === value}
                    onClick={() => updateAppearance(value)}
                >
                    <Icon aria-hidden />
                    {label}
                </Button>
            ))}
        </div>
    );
}
