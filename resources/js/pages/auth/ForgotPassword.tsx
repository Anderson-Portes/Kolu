import { Link, useForm } from '@inertiajs/react';
import { Mail } from 'lucide-react';
import type { FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/AuthLayout';

interface ForgotPasswordFormData {
    email: string;
}

export default function ForgotPassword() {
    const { data, setData, post, processing, errors } = useForm<ForgotPasswordFormData>({
        email: '',
    });

    function handleSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        post('/forgot-password');
    }

    return (
        <AuthLayout
            title="Recuperar senha"
            heading="Esqueceu sua senha?"
            description="Informe seu e-mail para receber um link de redefinição de senha"
            footer={
                <span>
                    Lembrou sua senha?{' '}
                    <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
                        Voltar para o login
                    </Link>
                </span>
            }
        >
            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                    <Label htmlFor="email">E-mail</Label>
                    <Input
                        id="email"
                        type="email"
                        value={data.email}
                        onChange={(event) => setData('email', event.target.value)}
                        placeholder="voce@empresa.com"
                        autoComplete="username"
                        autoFocus
                        required
                    />
                    {errors.email ? <p className="text-sm text-destructive">{errors.email}</p> : null}
                </div>

                <Button type="submit" className="w-full" disabled={processing}>
                    <Mail className="size-4" />
                    {processing ? 'Enviando link...' : 'Enviar link de redefinição'}
                </Button>
            </form>
        </AuthLayout>
    );
}
