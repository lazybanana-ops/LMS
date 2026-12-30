import type { PropsWithChildren } from 'react';
import { SoundToggle } from '@/components/button-sounds';
import { Brand } from '@/campus/layout';

export default function AuthLayout({
    title,
    description,
    children,
}: PropsWithChildren<{ title: string; description: string }>) {
    return (
        <div className="login-screen">
            <div className="campus-art" aria-hidden="true"></div>
            <main>
                <div className="login-box">
                    <div className="login-brand">
                        <Brand />
                        <SoundToggle />
                    </div>
                    <h1>{title}</h1>
                    <p>{description}</p>
                    {children}
                </div>
            </main>
        </div>
    );
}
