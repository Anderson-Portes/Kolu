import { Link, useForm } from '@inertiajs/react';
import { UserPlus } from 'lucide-react';
import type { FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/AuthLayout';

interface RegisterFormData {
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
}

export default function Register() {
    const { data, setData, post, processing, errors, reset } = useForm<RegisterFormData>({
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
    });

    function handleSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        post('/register', {
            onFinish: () => reset('password', 'password_confirmation'),
        });
    }

    return (
        <AuthLayout
            title="Cadastrar"
            heading="Crie sua conta"
            description="Comece a explorar datasets colunares e consultas SQL no Kolu"
            footer={
                <span>
                    Já possui uma conta?{' '}
                    <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
                        Entrar
                    </Link>
                </span>
            }
        >
            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                    <Label htmlFor="name">Nome</Label>
                    <Input
                        id="name"
                        type="text"
                        value={data.name}
                        onChange={(event) => setData('name', event.target.value)}
                        placeholder="Seu nome completo"
                        autoComplete="name"
                        autoFocus
                        required
                    />
                    {errors.name ? <p className="text-sm text-destructive">{errors.name}</p> : null}
                </div>

                <div className="space-y-2">
                    <Label htmlFor="email">E-mail</Label>
                    <Input
                        id="email"
                        type="email"
                        value={data.email}
                        onChange={(event) => setData('email', event.target.value)}
                        placeholder="voce@empresa.com"
                        autoComplete="username"
                        required
                    />
                    {errors.email ? <p className="text-sm text-destructive">{errors.email}</p> : null}
                </div>

                <div className="space-y-2">
                    <Label htmlFor="password">Senha</Label>
                    <Input
                        id="password"
                        type="password"
                        value={data.password}
                        onChange={(event) => setData('password', event.target.value)}
                        autoComplete="new-password"
                        required
                    />
                    {errors.password ? <p className="text-sm text-destructive">{errors.password}</p> : null}
                </div>

                <div className="space-y-2">
                    <Label htmlFor="password_confirmation">Confirmar senha</Label>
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
                    <UserPlus className="size-4" />
                    {processing ? 'Criando conta...' : 'Cadastrar'}
                </Button>
            </form>
        </AuthLayout>
    );
}
