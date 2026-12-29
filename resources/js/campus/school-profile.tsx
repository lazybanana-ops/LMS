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
                    <label>
                        Time zone
                        <input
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
                    </label>
                </Editor>
            </Title>
            <dl className="panel">
                {[
                    ['School name', school.name],
                    ['Address', school.address || 'No address added'],
                    ['Time zone', school.timezone],
                ].map(([key, val]) => (
                    <div className="row" key={key}>
                        <dt>{key}</dt>
                        <dd>{val}</dd>
                    </div>
                ))}
            </dl>
        </>
    );
}
