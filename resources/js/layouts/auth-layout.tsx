import type { PropsWithChildren } from 'react';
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
                    <Brand />
                    <h1>{title}</h1>
                    <p>{description}</p>
                    {children}
                </div>
            </main>
        </div>
    );
}
