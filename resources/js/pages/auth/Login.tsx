import { Link, useForm } from '@inertiajs/react';
import { LogIn } from 'lucide-react';
import type { FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/AuthLayout';

interface LoginFormData {
    email: string;
    password: string;
    remember: boolean;
}

export default function Login() {
    const { data, setData, post, processing, errors, reset } = useForm<LoginFormData>({
        email: '',
        password: '',
        remember: false,
    });

    function handleSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        post('/login', {
            onFinish: () => reset('password'),
        });
    }

    return (
        <AuthLayout
            title="Entrar"
            heading="Acesse sua conta"
            description="Entre com seu e-mail e senha para abrir a área interna do Kolu"
            footer={
                <span>
                    Ainda não tem conta?{' '}
                    <Link href="/register" className="font-medium text-foreground underline underline-offset-4">
                        Cadastre-se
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

                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <Label htmlFor="password">Senha</Label>
                        <Link
                            href="/forgot-password"
                            className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
                        >
                            Esqueceu a senha?
                        </Link>
                    </div>
                    <Input
                        id="password"
                        type="password"
                        value={data.password}
                        onChange={(event) => setData('password', event.target.value)}
                        autoComplete="current-password"
                        required
                    />
                    {errors.password ? <p className="text-sm text-destructive">{errors.password}</p> : null}
                </div>

                <div className="flex items-center gap-2">
                    <Checkbox
                        id="remember"
                        checked={data.remember}
                        onCheckedChange={(checked) => setData('remember', checked === true)}
                    />
                    <Label htmlFor="remember" className="cursor-pointer text-sm font-normal">
                        Manter sessão conectada
                    </Label>
                </div>

                <Button type="submit" className="w-full" disabled={processing}>
                    <LogIn className="size-4" />
                    {processing ? 'Entrando...' : 'Entrar'}
                </Button>
            </form>
        </AuthLayout>
    );
}
