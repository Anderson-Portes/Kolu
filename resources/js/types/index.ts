import type { PageProps } from '@inertiajs/core';

export interface AuthUser {
    id: number;
    name: string;
    email: string;
    email_verified_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface AuthProps {
    user: AuthUser | null;
}

export interface SharedProps extends PageProps {
    name: string;
    auth: AuthProps;
    status: string | null;
}

