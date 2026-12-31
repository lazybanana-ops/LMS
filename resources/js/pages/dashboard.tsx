import { Head, usePage } from '@inertiajs/react';
import { School } from 'lucide-react';
import { useEffect } from 'react';
import { toast } from 'sonner';
import Layout from '@/campus/layout';
import { ClassBoard } from '@/campus/class-board';
import { Families } from '@/campus/families';
import { ClassGames } from '@/campus/games';
import { FamilyOverview, LearningMaps } from '@/campus/learning-maps';
import { People } from '@/campus/people';
import { MyPet } from '@/campus/pet';
import { SchoolProfile } from '@/campus/school-profile';
import { Years } from '@/campus/academic-years';
import { SubjectPage, Subjects } from '@/campus/subjects';
import { Sections } from '@/campus/sections';
import { ClassList } from '@/campus/roster';
import { Overview } from '@/campus/overview';
import { Empty } from '@/campus/forms';
import type { Portal } from '@/campus/types';
export default function Dashboard(props: Portal) {
    const {
        screen,
        board,
        school,
        years = [],
        sections = [],
        people,
        pet,
        family,
        games,
        learning,
        filters,
        section,
        candidates,
        subjects = [],
        success,
    } = props;
    const { user } = usePage().props.auth;
    const admin = user.role === 'admin';
    useEffect(() => {
        if (success) toast.success(success);
    }, [success, props]);
    return (
        <Layout>
            <Head
                title={
                    props.subject?.name ??
                    screen
                        .replace('-', ' ')
                        .replace(/^./, (letter) => letter.toUpperCase())
                }
            />
            {!school ? (
                <Empty icon={School}>
                    Contact your administrator to connect this account to a
                    school.
                </Empty>
            ) : (
                <>
                    {screen === 'dashboard' &&
                        (user.role === 'parent' && learning ? (
                            <FamilyOverview learning={learning} />
                        ) : (
                            <Overview portal={props} admin={admin} />
                        ))}
                    {board && (
                        <ClassBoard
                            key={board.kind}
                            board={board}
                            role={user.role}
                            timeZone={school.timezone}
                        />
                    )}
                    {screen === 'families' && family && (
                        <Families family={family} />
                    )}
                    {screen === 'learning-maps' && learning && (
                        <LearningMaps learning={learning} role={user.role} />
                    )}
                    {screen === 'games' && games && (
                        <ClassGames
                            games={games}
                            teacher={user.role === 'teacher'}
                        />
                    )}
                    {screen === 'my-pet' && pet && <MyPet pet={pet} />}
                    {screen === 'school' && <SchoolProfile school={school} />}
                    {screen === 'academic-years' && <Years years={years} />}
                    {screen === 'people' && people && (
                        <People
                            people={people}
                            filters={filters}
                            id={user.id}
                        />
                    )}
                    {screen === 'sections' && (
                        <Sections
                            years={years}
                            sections={sections}
                            admin={admin}
                        />
                    )}
                    {screen === 'roster' && section && (
                        <ClassList
                            section={section}
                            subjects={props.sectionSubjects ?? []}
                            candidates={candidates}
                        />
                    )}
                    {screen === 'subjects' && (
                        <Subjects subjects={subjects} admin={admin} />
                    )}
                    {screen === 'subject' && props.subject && (
                        <SubjectPage
                            key={props.subject.id}
                            subject={props.subject}
                            sections={sections}
                            role={user.role}
                            timeZone={school.timezone}
                            section={props.sectionFilter ?? null}
                            work={props.work}
                            forum={props.forum}
                        />
                    )}
                </>
            )}
        </Layout>
    );
}
