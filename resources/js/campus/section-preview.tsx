import { Link } from '@inertiajs/react';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { ArrowRight, Presentation } from 'lucide-react';
import { Empty } from './forms';
import { teacherNames } from './types';
import type { Section } from './types';

export function SectionPreview({ sections }: { sections: Section[] }) {
    if (!sections.length) {
        return <Empty icon={Presentation}>No current sections yet.</Empty>;
    }
    return (
        <TableContainer>
            <Table size="small" aria-label="Current sections">
                <TableHead>
                    <TableRow>
                        <TableCell>Section</TableCell>
                        <TableCell>Grade</TableCell>
                        <TableCell>Teachers</TableCell>
                        <TableCell>Students</TableCell>
                        <TableCell aria-label="Actions" />
                    </TableRow>
                </TableHead>
                <TableBody>
                    {sections.map((section) => (
                        <TableRow key={section.id}>
                            <TableCell>
                                <Link
                                    href={'/sections/' + section.id}
                                    className="text-link"
                                >
                                    {section.name}
                                </Link>
                            </TableCell>
                            <TableCell>Grade {section.grade}</TableCell>
                            <TableCell>{teacherNames(section)}</TableCell>
                            <TableCell>{section.students_count}</TableCell>
                            <TableCell>
                                <Link
                                    className="icon"
                                    aria-label={'Open ' + section.name}
                                    href={'/sections/' + section.id}
                                >
                                    <ArrowRight />
                                </Link>
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </TableContainer>
    );
}
