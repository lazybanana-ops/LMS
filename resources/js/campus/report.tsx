import type { PropsWithChildren, ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

type ReportProps = PropsWithChildren<{
    title: string;
    detail?: string;
    action?: ReactNode;
    className: string;
}>;

export function Report({
    title,
    detail,
    action,
    children,
    className,
}: ReportProps) {
    return (
        <Card className={cn('report', className)}>
            <header>
                <div>
                    <h2>{title}</h2>
                    {detail && <p>{detail}</p>}
                </div>
                {action}
            </header>
            {children}
        </Card>
    );
}
