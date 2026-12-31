import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MapPinOff } from 'lucide-react';
import { Editor, Field, Title } from './forms';
import type { School } from './types';
export function SchoolProfile({ school }: { school: School }) {
    return (
        <>
            <Title
                title="School settings"
                detail="School information shown across the portal."
            >
                <Editor
                    url="/school"
                    method="put"
                    title="Edit school"
                    trigger="Edit school"
                >
                    <Field
                        label="School name"
                        name="name"
                        value={school.name}
                    />
                    <Field
                        label="Address (optional)"
                        name="address"
                        value={school.address}
                        optional
                    />
                    <Label>
                        Time zone
                        <Input
                            name="timezone"
                            list="zones"
                            defaultValue={school.timezone}
                            required
                        />
                        <datalist id="zones">
                            {[
                                'UTC',
                                'Asia/Singapore',
                                ...Intl.supportedValuesOf('timeZone'),
                            ].map((zone, i) => (
                                <option key={i} value={zone} />
                            ))}
                        </datalist>
                    </Label>
                </Editor>
            </Title>
            <Card className="panel">
                <dl>
                    {(
                        [
                            ['School name', school.name],
                            [
                                'Address',
                                school.address || (
                                    <span className="empty-inline">
                                        <MapPinOff aria-hidden />
                                        No address added
                                    </span>
                                ),
                            ],
                            ['Time zone', school.timezone],
                        ] as const
                    ).map(([key, val]) => (
                        <div className="row" key={key}>
                            <dt>{key}</dt>
                            <dd>{val}</dd>
                        </div>
                    ))}
                </dl>
            </Card>
        </>
    );
}
