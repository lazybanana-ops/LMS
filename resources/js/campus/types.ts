import type { FamilyDirectory } from './families';

export type Role = 'admin' | 'teacher' | 'student' | 'parent';
export type Member = { id: number; name: string; active: boolean };
export type Person = Member & { role: Role; email: string };
export type School = { name: string; address: string | null; timezone: string };
export type Period = {
    id: number;
    name: string;
    starts_on: string;
    ends_on: string;
};
export type Year = Period & { is_current: boolean; grading_periods: Period[] };
export type Section = {
    id: number;
    name: string;
    grade: number;
    academic_year_id: number;
    teachers: Member[];
    students_count: number;
};
export type Roster = Section & { academic_year: Year; students?: Member[] };
export type Competency = { id: number; description: string };
export type Subject = {
    id: number;
    name: string;
    grade: number;
    code: string;
    competencies: Competency[];
};
export type Directory = {
    data: Person[];
    total: number;
    from: number | null;
    to: number | null;
    prev_page_url: string | null;
    next_page_url: string | null;
};
export const stages = {
    not_started: 'Not started',
    practicing: 'Practicing',
    mastered: 'Mastered',
};
export type Stage = keyof typeof stages;
type Learner = Pick<Member, 'id' | 'name'>;
type ClassOption = Pick<Section, 'id' | 'grade' | 'name'>;
export type Learning = {
    year: Pick<Year, 'id' | 'name'> | null;
    periods: Period[];
    schedule: Record<number, number | undefined>;
    progress: Record<number, Stage | undefined>;
    subjects: Subject[];
    grade?: number;
    sections?: ClassOption[];
    section?: ClassOption | null;
    students?: Learner[];
    student?: Learner | null;
    teachers?: string[];
};

export type Portal = {
    family?: FamilyDirectory;
    learning?: Learning;
    screen: string;
    school: School | null;
    success?: string;
    years?: Year[];
    sections?: Section[];
    counts?: Partial<Record<Role, number>>;
    subjectCount?: number;
    subjects?: Subject[];
    people?: Directory;
    filters?: { search?: string; role?: string };
    section?: Roster;
    candidates?: Person[];
};
export const grades = [1, 2, 3, 4, 5, 6];
export const roles = {
    admin: 'Administrator',
    teacher: 'Teacher',
    student: 'Student',
    parent: 'Parent',
};
export const date = (value: string) =>
    new Date(value + 'T12:00:00').toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
export const range = (item: Period) =>
    date(item.starts_on) + ' – ' + date(item.ends_on);
export const current = (years: Year[]) =>
    years.find((y) => y.is_current) ?? years[0];
