import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { CalendarPlus } from 'lucide-react';
import { Empty, Field, Remove, Title, RecordEditor } from './forms';
import type { Period, Year } from './types';
import { range } from './types';

function Dates({ item }: { item?: Period }) {
    return (
        <>
            <Field label="Name" name="name" value={item?.name} />
            <div className="pair">
                <Field
                    label="Start date"
                    type="date"
                    name="starts_on"
                    value={item?.starts_on}
                />
                <Field
                    label="End date"
                    type="date"
                    name="ends_on"
                    value={item?.ends_on}
                />
            </div>
        </>
    );
}

export function YearEditor({ year }: { year?: Year }) {
    return (
        <RecordEditor
            label="academic year"
            resource="/academic-years"
            id={year?.id}
        >
            <Dates item={year} />
            <Label className="check">
                <Checkbox
                    name="is_current"
                    defaultChecked={year?.is_current ?? true}
                />
                Set as current academic year
            </Label>
        </RecordEditor>
    );
}

function PeriodEditor({ year, item }: { year: Year; item?: Period }) {
    return (
        <RecordEditor
            label="grading period"
            resource="/grading-periods"
            id={item?.id}
            secondary
        >
            <p>
                {year.name} · {range(year)}
            </p>
            <Dates item={item} />
            <input type="hidden" name="academic_year_id" value={year.id} />
        </RecordEditor>
    );
}

export function Years({ years }: { years: Year[] }) {
    return (
        <>
            <Title
                title="Academic years"
                detail="Set the school calendar and grading periods."
            >
                <YearEditor />
            </Title>
            {years.map((y) => (
                <Card key={y.id} className="panel">
                    <header>
                        <div>
                            <h2>
                                {y.name}{' '}
                                {y.is_current && (
                                    <Badge className="status">Current</Badge>
                                )}
                            </h2>
                            <p>{range(y)}</p>
                        </div>
                        <div className="actions">
                            <YearEditor year={y} />
                            <Remove
                                url={'/academic-years/' + y.id}
                                name={y.name}
                            />
                        </div>
                    </header>
                    {y.grading_periods.map((p) => (
                        <div key={p.id} className="row">
                            <strong>{p.name}</strong>
                            <span>{range(p)}</span>
                            <div className="actions">
                                <PeriodEditor item={p} year={y} />
                                <Remove
                                    url={'/grading-periods/' + p.id}
                                    name={p.name}
                                />
                            </div>
                        </div>
                    ))}
                    <div className="row">
                        <PeriodEditor year={y} />
                    </div>
                </Card>
            ))}
            {!years.length && (
                <Empty icon={CalendarPlus}>
                    Add the first academic year to start creating sections.
                </Empty>
            )}
        </>
    );
}
