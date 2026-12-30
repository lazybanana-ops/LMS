import { Head, usePage } from '@inertiajs/react';
import { useEffect } from 'react';
import { toast } from 'sonner';
import Layout from '@/campus/layout';
import { Families } from '@/campus/families';
import { FamilyOverview, LearningMaps } from '@/campus/learning-maps';
import { People } from '@/campus/people';
import { SchoolProfile } from '@/campus/school-profile';
import { Years } from '@/campus/academic-years';
import { Subjects } from '@/campus/subjects';
import { Sections } from '@/campus/sections';
import { ClassList } from '@/campus/roster';
import { Overview } from '@/campus/overview';
import { Empty } from '@/campus/forms';
import type { Portal } from '@/campus/types';
export default function Dashboard(props: Portal) {
    const {
        screen,
        school,
        years = [],
        sections = [],
        people,
        family,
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
                title={screen
                    .replace('-', ' ')
                    .replace(/^./, (letter) => letter.toUpperCase())}
            />
            {!school ? (
                <Empty>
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
                    {screen === 'families' && family && (
                        <Families family={family} />
                    )}
                    {screen === 'learning-maps' && learning && (
                        <LearningMaps learning={learning} role={user.role} />
                    )}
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
                        <ClassList section={section} candidates={candidates} />
                    )}
                    {screen === 'subjects' && (
                        <Subjects subjects={subjects} admin={admin} />
                    )}
                </>
            )}
        </Layout>
    );
}
