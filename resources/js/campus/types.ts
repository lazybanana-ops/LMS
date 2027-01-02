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
type MemberView = { page: number; sort: string; direction: 'asc' | 'desc' };
export type Roster = Section & {
    academic_year: Year;
    students?: Member[];
    teachers_count: number;
    teachers_view: MemberView;
    students_view?: MemberView;
};
export type Competency = { id: number; description: string };
export type Subject = {
    id: number;
    name: string;
    grade: number;
    code: string;
    competencies: Competency[];
};
export type SectionSubject = Pick<Subject, 'id' | 'name' | 'code'>;
export type SubjectOption = SectionSubject & { grade: number };
export type SubjectSummary = SubjectOption & {
    materials: number;
    quizzes: number;
    discussions: number;
};
export type Directory = {
    data: Person[];
    current_page: number;
    per_page: number;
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
export type ClassOption = Pick<Section, 'id' | 'grade' | 'name'>;
export type Quiz = {
    count: number;
    score: number | null;
    questions: { prompt: string; choices: string[] }[];
    results: { name: string; section_id: number; score: number }[] | null;
};
export type ClassPost = {
    id: number;
    subjectId: number | null;
    title: string;
    message: string | null;
    author: string | null;
    role: 'admin' | 'teacher';
    published: string;
    schoolWide: boolean;
    sectionIds: number[];
    audience: 'students' | 'parents' | 'both';
    canRemove: boolean;
    files: { name: string; size: number }[];
    quiz: Quiz | null;
};
export type PageLinks = {
    previous: string | null;
    next: string | null;
};
export type PostFeed = PageLinks & {
    subjects: SubjectOption[];
    sections: ClassOption[];
    section: number | null;
    posts: ClassPost[];
};
export type Board = PostFeed & {
    kind: 'announcements' | 'materials' | 'quizzes';
};
export type ForumNode = {
    type:
        | 'doc'
        | 'paragraph'
        | 'blockquote'
        | 'orderedList'
        | 'bulletList'
        | 'listItem'
        | 'text'
        | 'hardBreak';
    content?: ForumNode[];
    text?: string;
    marks?: ('bold' | 'italic' | 'underline' | 'strike' | 'code')[];
    href?: string;
    start?: number;
};
export type ForumPost = {
    id: number;
    sectionId: number;
    title: string | null;
    message: string;
    body: ForumNode | null;
    score: number;
    vote: number;
    replyToId: number | null;
    author: string | null;
    role: 'teacher' | 'student';
    published: string;
    replies: number;
};
export type Forum = PageLinks & {
    sort: 'new' | 'top' | 'discussed';
    discussions: number;
    comments: number;
    thread: ForumPost | null;
    comment: ForumPost | null;
    posts: (ForumPost & { children: ForumPost[] })[];
};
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

export type Game = 'math' | 'words';
export type Challenge = {
    id: number;
    title: string;
    target: number;
    stars: number;
    contributors: number;
    mine: number;
    status: 'active' | 'completed' | 'ended';
};
export type Games = {
    year: Pick<Year, 'id' | 'name'> | null;
    sections: ClassOption[];
    section: ClassOption | null;
    challenge: Challenge | null;
    length: number;
    best: Partial<Record<Game, number>>;
};

export type Accessory = 'scarf' | 'glasses' | 'flower' | 'crown';
export type Trick = 'hop' | 'spin' | 'rainbow';
export type PetProfile = {
    species: 'cat' | 'dog' | 'bunny';
    name: string;
    color: 'honey' | 'peach' | 'lilac' | 'mint';
    accessory: Accessory | null;
};
export type PetData = {
    profile: PetProfile | null;
    points: number;
    accessories: Record<Accessory, number>;
    abilities: Record<Trick, number>;
    canPlay: boolean;
    mastered: number;
    rounds: number;
    cheers: string[];
};

export type Portal = {
    board?: Board;
    pet?: PetData;
    games?: Games;
    family?: FamilyDirectory;
    learning?: Learning;
    screen: string;
    school: School | null;
    success?: string;
    years?: Year[];
    sections?: Section[];
    counts?: Partial<Record<Role, number>>;
    subjectCount?: number;
    subjects?: SubjectSummary[];
    subject?: Subject;
    work?: PostFeed | null;
    forum?: Forum | null;
    sectionFilter?: number | null;
    people?: Directory;
    filters?: {
        search?: string;
        role?: string;
        status?: 'active' | 'inactive';
        verification?: 'verified' | 'unverified';
        sort?: string;
        direction?: 'asc' | 'desc';
        per_page?: string;
    };
    section?: Roster;
    sectionSubjects?: SectionSubject[];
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

export function teacherNames(section: Section) {
    return (
        section.teachers.map((teacher) => teacher.name).join(', ') ||
        'Unassigned'
    );
}
