import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    BarChart3,
    Database,
    FileSpreadsheet,
    Layers,
    LayoutDashboard,
    LogIn,
    Moon,
    Play,
    ShieldCheck,
    Sparkles,
    Sun,
    Terminal,
    UserPlus,
    Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { SharedProps } from '@/types';

interface WelcomeProps {
    laravelVersion: string;
}

interface FeatureItem {
    title: string;
    description: string;
    badge: string;
    icon: typeof Database;
}

interface WorkflowStep {
    step: string;
    title: string;
    description: string;
}

const FEATURES: FeatureItem[] = [
    {
        title: 'Ingestão em Streaming & Parquet Zstd',
        description:
            'Envie arquivos CSV, JSON/NDJSON, Excel (.xlsx) e Parquet via streaming e converta em background jobs para Apache Parquet comprimido com Zstd.',
        badge: 'Zero ETL pesado',
        icon: FileSpreadsheet,
    },
    {
        title: 'Profiling Automático de Colunas',
        description:
            'Workers em segundo plano extraem tipos inferidos no padrão Arrow, percentuais de nulos, cardinalidade distinta, mínimos, máximos e distribuições.',
        badge: 'Background Queue',
        icon: BarChart3,
    },
    {
        title: 'SQL Colunar Cross-File & EXPLAIN',
        description:
            'Consulte múltiplos arquivos juntos com JOIN, GROUP BY, CTEs e window functions usando Apache DataFusion, com inspeção de planos lógicos e físicos.',
        badge: 'Apache DataFusion',
        icon: Terminal,
    },
    {
        title: 'Materializações & Exportação Direta',
        description:
            'Salve resultados de consultas SQL como novos datasets Parquet materializados em fila ou exporte diretamente para Parquet, CSV e JSON.',
        badge: 'Alta vazão',
        icon: Layers,
    },
];

const WORKFLOW_STEPS: WorkflowStep[] = [
    {
        step: '01',
        title: 'Conecte e envie seus arquivos',
        description:
            'Faça upload de datasets tabulares ou semi-estruturados sem precisar importá-los para bancos transacionais linha a linha.',
    },
    {
        step: '02',
        title: 'Otimização e profiling automático',
        description:
            'Filas assíncronas convertem os dados para Parquet colunar e geram estatísticas completas de cada coluna.',
    },
    {
        step: '03',
        title: 'Consulte com SQL e materialize',
        description:
            'Execute SQL analítico entre arquivos, analise planos EXPLAIN e gere novos datasets derivados com segurança de tipos em Rust.',
    },
];

const TECH_STACK = [
    'Rust + Tokio + Axum',
    'Laravel for Rust',
    'Apache Arrow',
    'Apache Parquet',
    'Apache DataFusion',
    'PostgreSQL + Redis',
    'Inertia + React + TypeScript',
];

const SAMPLE_SQL = `SELECT
    region,
    COUNT(*) AS total_orders,
    ROUND(SUM(revenue), 2) AS net_revenue
FROM read_parquet('sales_2026.parquet') AS s
JOIN read_csv('regions.csv') AS r
    ON s.region_id = r.id
GROUP BY region
ORDER BY net_revenue DESC;`;

export default function Welcome({ laravelVersion }: WelcomeProps) {
    const { auth } = usePage<SharedProps>().props;
    const user = auth?.user ?? null;

    const [isDark, setIsDark] = useState<boolean>(false);

    useEffect(() => {
        const storedTheme = window.localStorage.getItem('kolu-theme');
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        const shouldUseDark = storedTheme ? storedTheme === 'dark' : prefersDark;

        document.documentElement.classList.toggle('dark', shouldUseDark);
        setIsDark(shouldUseDark);
    }, []);

    function toggleTheme(): void {
        const nextTheme = !isDark;
        document.documentElement.classList.toggle('dark', nextTheme);
        window.localStorage.setItem('kolu-theme', nextTheme ? 'dark' : 'light');
        setIsDark(nextTheme);
    }

    return (
        <>
            <Head title="Kolu — Bancada Analítica Colunar em Rust" />

            <div className="min-h-screen bg-background text-foreground selection:bg-primary selection:text-primary-foreground">
                <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
                    <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
                        <div className="flex items-center gap-6">
                            <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
                                <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
                                    <Database className="size-4" />
                                </span>
                                <span className="text-lg">Kolu</span>
                            </Link>

                            <nav className="hidden items-center gap-5 text-sm text-muted-foreground md:flex">
                                <a href="#recursos" className="transition-colors hover:text-foreground">
                                    Recursos
                                </a>
                                <a href="#como-funciona" className="transition-colors hover:text-foreground">
                                    Como funciona
                                </a>
                                <a href="#arquitetura" className="transition-colors hover:text-foreground">
                                    Arquitetura
                                </a>
                            </nav>
                        </div>

                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={toggleTheme}
                                aria-label={isDark ? 'Ativar tema claro' : 'Ativar tema escuro'}
                            >
                                {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
                            </Button>

                            {user ? (
                                <>
                                    <span className="hidden px-2 text-sm text-muted-foreground lg:inline">
                                        Olá, <strong className="font-medium text-foreground">{user.name}</strong>
                                    </span>
                                    <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
                                        <Link href="/datasets">
                                            <Database className="size-4" />
                                            Datasets
                                        </Link>
                                    </Button>
                                    <Button asChild variant="outline" size="sm" className="hidden md:inline-flex">
                                        <Link href="/sql">
                                            <Terminal className="size-4" />
                                            SQL Workbench
                                        </Link>
                                    </Button>
                                    <Button asChild size="sm">
                                        <Link href="/dashboard">
                                            <LayoutDashboard className="size-4" />
                                            Área Interna
                                        </Link>
                                    </Button>
                                </>
                            ) : (
                                <>
                                    <Button asChild variant="ghost" size="sm">
                                        <Link href="/login">
                                            <LogIn className="size-4" />
                                            Entrar
                                        </Link>
                                    </Button>
                                    <Button asChild size="sm">
                                        <Link href="/register">
                                            <UserPlus className="size-4" />
                                            Cadastrar
                                        </Link>
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>
                </header>

                <main>
                    <section className="relative overflow-hidden border-b border-border/60">
                        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-24">
                            <div className="space-y-6">
                                <div className="flex flex-wrap items-center gap-2">
                                    <Badge variant="secondary" className="gap-1.5 px-3 py-1">
                                        <Sparkles className="size-3.5" />
                                        Columnar Analytical Workbench
                                    </Badge>
                                    <Badge variant="outline" className="px-3 py-1">
                                        Laravel for Rust v{laravelVersion}
                                    </Badge>
                                </div>

                                <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
                                    SQL analítico direto em arquivos grandes, na velocidade de{' '}
                                    <span className="font-serif italic">Apache Arrow &amp; Rust</span>.
                                </h1>

                                <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                                    O Kolu permite ingerir arquivos Parquet, CSV, JSON/NDJSON e Excel via streaming,
                                    perfilar colunas automaticamente em filas assíncronas e executar SQL cross-file sem
                                    depender de bancos orientados a linhas.
                                </p>

                                {user ? (
                                    <div className="flex flex-wrap items-center gap-3 pt-2">
                                        <Button asChild size="lg">
                                            <Link href="/dashboard">
                                                <LayoutDashboard className="size-4" />
                                                Acessar Dashboard
                                                <ArrowRight className="size-4" />
                                            </Link>
                                        </Button>
                                        <Button asChild variant="outline" size="lg">
                                            <Link href="/datasets">
                                                <Database className="size-4" />
                                                Gerenciar Datasets
                                            </Link>
                                        </Button>
                                        <Button asChild variant="secondary" size="lg">
                                            <Link href="/sql">
                                                <Terminal className="size-4" />
                                                Abrir SQL Workbench
                                            </Link>
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="flex flex-wrap items-center gap-3 pt-2">
                                        <Button asChild size="lg">
                                            <Link href="/register">
                                                <UserPlus className="size-4" />
                                                Criar conta gratuita
                                                <ArrowRight className="size-4" />
                                            </Link>
                                        </Button>
                                        <Button asChild variant="outline" size="lg">
                                            <Link href="/login">
                                                <LogIn className="size-4" />
                                                Já tenho conta
                                            </Link>
                                        </Button>
                                        <Button asChild variant="ghost" size="lg">
                                            <a href="#recursos">Explorar recursos</a>
                                        </Button>
                                    </div>
                                )}

                                <div className="grid grid-cols-3 gap-4 border-t border-border/60 pt-6 text-sm">
                                    <div>
                                        <div className="font-semibold text-foreground">Parquet + Zstd</div>
                                        <div className="text-muted-foreground">Conversão em fila</div>
                                    </div>
                                    <div>
                                        <div className="font-semibold text-foreground">EXPLAIN Plan</div>
                                        <div className="text-muted-foreground">Lógico e físico</div>
                                    </div>
                                    <div>
                                        <div className="font-semibold text-foreground">Cross-File SQL</div>
                                        <div className="text-muted-foreground">JOINs e CTEs</div>
                                    </div>
                                </div>
                            </div>

                            <Card className="overflow-hidden border-border/80 bg-card shadow-lg">
                                <CardHeader className="border-b border-border/60 bg-muted/40 pb-4">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className="size-2.5 rounded-full bg-emerald-500" />
                                            <CardTitle className="text-sm font-medium">kolu-sql-session.sql</CardTitle>
                                        </div>
                                        <Badge variant="outline" className="font-mono text-[11px]">
                                            DataFusion Engine
                                        </Badge>
                                    </div>
                                    <CardDescription>
                                        Consulta colunar combinando Parquet e CSV sem importação prévia
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4 pt-5">
                                    <pre className="overflow-x-auto rounded-lg border border-border/60 bg-muted/50 p-4 font-mono text-xs leading-relaxed text-foreground">
                                        <code>{SAMPLE_SQL}</code>
                                    </pre>

                                    <div className="grid grid-cols-3 gap-3">
                                        <div className="rounded-lg border border-border/60 bg-background p-3">
                                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                                <Zap className="size-3.5 text-amber-500" />
                                                Execução
                                            </div>
                                            <div className="mt-1 font-mono text-sm font-semibold">42 ms</div>
                                        </div>
                                        <div className="rounded-lg border border-border/60 bg-background p-3">
                                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                                <Play className="size-3.5 text-emerald-500" />
                                                Linhas lidas
                                            </div>
                                            <div className="mt-1 font-mono text-sm font-semibold">1.4M rows</div>
                                        </div>
                                        <div className="rounded-lg border border-border/60 bg-background p-3">
                                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                                <ShieldCheck className="size-3.5 text-sky-500" />
                                                Compressão
                                            </div>
                                            <div className="mt-1 font-mono text-sm font-semibold">Zstd 4.8x</div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </section>

                    <section id="recursos" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
                        <div className="mb-10 max-w-2xl space-y-2">
                            <Badge variant="outline">Recursos principais</Badge>
                            <h2 className="text-3xl font-semibold tracking-tight">
                                Engenharia de dados colunar sem atrito
                            </h2>
                            <p className="text-muted-foreground">
                                Do upload em streaming à materialização de novos arquivos Parquet, cada etapa roda com
                                segurança de tipos e processamento assíncrono.
                            </p>
                        </div>

                        <div className="grid gap-6 md:grid-cols-2">
                            {FEATURES.map((feature) => {
                                const IconComponent = feature.icon;

                                return (
                                    <Card
                                        key={feature.title}
                                        className="border-border/70 transition-shadow hover:shadow-md"
                                    >
                                        <CardHeader>
                                            <div className="mb-2 flex items-center justify-between">
                                                <span className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                                    <IconComponent className="size-5" />
                                                </span>
                                                <Badge variant="secondary">{feature.badge}</Badge>
                                            </div>
                                            <CardTitle className="text-lg">{feature.title}</CardTitle>
                                            <CardDescription className="text-sm leading-relaxed">
                                                {feature.description}
                                            </CardDescription>
                                        </CardHeader>
                                    </Card>
                                );
                            })}
                        </div>
                    </section>

                    <section id="como-funciona" className="border-y border-border/60 bg-muted/30">
                        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
                            <div className="mb-10 max-w-2xl space-y-2">
                                <Badge variant="outline">Fluxo de trabalho</Badge>
                                <h2 className="text-3xl font-semibold tracking-tight">
                                    Do arquivo bruto ao insight em três passos
                                </h2>
                            </div>

                            <div className="grid gap-6 md:grid-cols-3">
                                {WORKFLOW_STEPS.map((item) => (
                                    <Card key={item.step} className="border-border/70 bg-background">
                                        <CardHeader>
                                            <span className="font-mono text-xs font-semibold text-muted-foreground">
                                                PASSO {item.step}
                                            </span>
                                            <CardTitle className="text-lg">{item.title}</CardTitle>
                                            <CardDescription className="text-sm leading-relaxed">
                                                {item.description}
                                            </CardDescription>
                                        </CardHeader>
                                    </Card>
                                ))}
                            </div>
                        </div>
                    </section>

                    <section id="arquitetura" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
                        <Card className="border-border/80 bg-card">
                            <CardHeader className="space-y-3">
                                <Badge variant="secondary" className="w-fit">
                                    Arquitetura &amp; Stack
                                </Badge>
                                <CardTitle className="text-2xl sm:text-3xl">
                                    Construído com Laravel for Rust e ecossistema Apache Arrow
                                </CardTitle>
                                <CardDescription className="max-w-2xl text-base">
                                    Backend compilado em Rust com Tokio, Axum e filas persistentes, aliado a um frontend
                                    Inertia + React + TypeScript estrito e componentes shadcn/ui.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-6">
                                <div className="flex flex-wrap gap-2">
                                    {TECH_STACK.map((tech) => (
                                        <Badge key={tech} variant="outline" className="px-3 py-1 text-xs">
                                            {tech}
                                        </Badge>
                                    ))}
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border/70 bg-muted/40 p-6">
                                    <div className="space-y-1">
                                        <h3 className="font-semibold">
                                            {user
                                                ? `Sessão ativa como ${user.name}`
                                                : 'Pronto para explorar seus datasets em alta velocidade?'}
                                        </h3>
                                        <p className="text-sm text-muted-foreground">
                                            {user
                                                ? 'Acesse diretamente o painel, seus datasets ou o editor SQL.'
                                                : 'Entre na sua conta ou crie um cadastro para acessar a área interna do Kolu.'}
                                        </p>
                                    </div>

                                    {user ? (
                                        <div className="flex flex-wrap gap-2">
                                            <Button asChild>
                                                <Link href="/dashboard">
                                                    <LayoutDashboard className="size-4" />
                                                    Ir para o Dashboard
                                                </Link>
                                            </Button>
                                            <Button asChild variant="outline">
                                                <Link href="/sql">
                                                    <Terminal className="size-4" />
                                                    SQL Workbench
                                                </Link>
                                            </Button>
                                        </div>
                                    ) : (
                                        <div className="flex flex-wrap gap-2">
                                            <Button asChild variant="outline">
                                                <Link href="/login">
                                                    <LogIn className="size-4" />
                                                    Entrar
                                                </Link>
                                            </Button>
                                            <Button asChild>
                                                <Link href="/register">
                                                    <UserPlus className="size-4" />
                                                    Cadastrar
                                                </Link>
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    </section>
                </main>

                <footer className="border-t border-border/60 py-8">
                    <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-sm text-muted-foreground sm:flex-row sm:px-6">
                        <div className="flex items-center gap-2">
                            <Database className="size-4 text-foreground" />
                            <span>Kolu — Columnar Analytical Data Workbench</span>
                        </div>
                        <span>Laravel for Rust v{laravelVersion}</span>
                    </div>
                </footer>
            </div>
        </>
    );
}
