import { Link, useForm } from '@inertiajs/react';
import { KeyRound } from 'lucide-react';
import type { FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/AuthLayout';

interface ResetPasswordProps {
    token: string;
    email: string;
}

interface ResetPasswordFormData {
    token: string;
    email: string;
    password: string;
    password_confirmation: string;
}

export default function ResetPassword({ token, email }: ResetPasswordProps) {
    const { data, setData, post, processing, errors, reset } = useForm<ResetPasswordFormData>({
        token,
        email,
        password: '',
        password_confirmation: '',
    });

    function handleSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        post('/reset-password', {
            onFinish: () => reset('password', 'password_confirmation'),
        });
    }

    return (
        <AuthLayout
            title="Redefinir senha"
            heading="Defina uma nova senha"
            description="Escolha uma nova senha para acessar sua conta do Kolu"
            footer={
                <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
                    Voltar para o login
                </Link>
            }
        >
            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                    <Label htmlFor="email">E-mail</Label>
                    <Input
                        id="email"
                        type="email"
                        value={data.email}
                        readOnly
                        autoComplete="username"
                        className="bg-muted/50"
                    />
                    {errors.email ? <p className="text-sm text-destructive">{errors.email}</p> : null}
                </div>

                <div className="space-y-2">
                    <Label htmlFor="password">Nova senha</Label>
                    <Input
                        id="password"
                        type="password"
                        value={data.password}
                        onChange={(event) => setData('password', event.target.value)}
                        autoComplete="new-password"
                        autoFocus
                        required
                    />
                    {errors.password ? <p className="text-sm text-destructive">{errors.password}</p> : null}
                </div>

                <div className="space-y-2">
                    <Label htmlFor="password_confirmation">Confirmar nova senha</Label>
                    <Input
                        id="password_confirmation"
                        type="password"
                        value={data.password_confirmation}
                        onChange={(event) => setData('password_confirmation', event.target.value)}
                        autoComplete="new-password"
                        required
                    />
                    {errors.password_confirmation ? (
                        <p className="text-sm text-destructive">{errors.password_confirmation}</p>
                    ) : null}
                </div>

                <Button type="submit" className="w-full" disabled={processing}>
                    <KeyRound className="size-4" />
                    {processing ? 'Redefinindo...' : 'Redefinir senha'}
                </Button>
            </form>
        </AuthLayout>
    );
}
