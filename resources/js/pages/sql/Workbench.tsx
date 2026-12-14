import { Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    Bookmark,
    Database,
    Download,
    Layers,
    Play,
    Sparkles,
    Table2,
    Terminal,
    Trash2,
} from 'lucide-react';
import { type FormEvent, type KeyboardEvent, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/AppLayout';
import type { DatasetColumnSchema, Project, SavedQuery } from '@/types';

interface WorkbenchDataset {
    id: number;
    name: string;
    table_name: string;
    row_count: number | null;
    schema_json: string | null;
}

interface WorkbenchProps {
    project: Project;
    datasets: WorkbenchDataset[];
    savedQueries: SavedQuery[];
}

interface QueryExecutionResult {
    columns: string[];
    rows: (string | null)[][];
    total_rows: number;
    truncated: boolean;
    execution_ms: number;
    explain_plan: string;
}

type ResultTab = 'rows' | 'explain';

function getXsrfToken(): string {
    const match = document.cookie.split('; ').find((entry) => entry.startsWith('XSRF-TOKEN='));
    if (!match) {
        return '';
    }
    return decodeURIComponent(match.split('=').slice(1).join('='));
}

function parseSchema(schemaJson: string | null): DatasetColumnSchema[] {
    if (!schemaJson) {
        return [];
    }

    try {
        const parsed: unknown = JSON.parse(schemaJson);
        if (!Array.isArray(parsed)) {
            return [];
        }
        return parsed.filter(
            (item): item is DatasetColumnSchema =>
                typeof item === 'object' &&
                item !== null &&
                'name' in item &&
                'data_type' in item &&
                'nullable' in item,
        );
    } catch {
        return [];
    }
}

export default function SqlWorkbench({ project, datasets, savedQueries }: WorkbenchProps) {
    const initialTable = datasets[0]?.table_name ?? 'seu_dataset';
    const [sql, setSql] = useState<string>(`SELECT *\nFROM ${initialTable}\nLIMIT 50;`);
    const [isExecuting, setIsExecuting] = useState<boolean>(false);
    const [isExporting, setIsExporting] = useState<boolean>(false);
    const [isMaterializing, setIsMaterializing] = useState<boolean>(false);
    const [isSavingQuery, setIsSavingQuery] = useState<boolean>(false);
    const [activeTab, setActiveTab] = useState<ResultTab>('rows');
    const [result, setResult] = useState<QueryExecutionResult | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [materializeName, setMaterializeName] = useState<string>('');
    const [savedQueryName, setSavedQueryName] = useState<string>('');

    async function executeQuery(): Promise<void> {
        setIsExecuting(true);
        setErrorMessage(null);

        try {
            const response = await fetch(`/projects/${project.id}/sql/execute`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-XSRF-TOKEN': getXsrfToken(),
                },
                body: JSON.stringify({ sql }),
            });

            const payload: unknown = await response.json();

            if (!response.ok) {
                const errObj = payload as { error?: string; message?: string };
                setErrorMessage(errObj.error ?? errObj.message ?? 'Erro ao executar consulta SQL.');
                setIsExecuting(false);
                return;
            }

            setResult(payload as QueryExecutionResult);
        } catch (error) {
            setErrorMessage(error instanceof Error ? error.message : 'Falha de rede ao executar SQL.');
        } finally {
            setIsExecuting(false);
        }
    }

    async function exportQuery(format: 'csv' | 'json' | 'parquet'): Promise<void> {
        setIsExporting(true);
        setErrorMessage(null);

        try {
            const response = await fetch(`/projects/${project.id}/sql/export`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-XSRF-TOKEN': getXsrfToken(),
                },
                body: JSON.stringify({ sql, format }),
            });

            if (!response.ok) {
                setErrorMessage(`Não foi possível exportar em ${format.toUpperCase()}.`);
                return;
            }

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = `kolu_project_${project.id}_query.${format === 'json' ? 'ndjson' : format}`;
            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();
            window.URL.revokeObjectURL(url);
        } catch (error) {
            setErrorMessage(error instanceof Error ? error.message : 'Erro ao exportar resultado.');
        } finally {
            setIsExporting(false);
        }
    }

    function handleMaterialize(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        if (!materializeName.trim()) {
            return;
        }

        setIsMaterializing(true);
        router.post(
            `/projects/${project.id}/sql/materialize`,
            { name: materializeName.trim(), sql },
            {
                onFinish: () => setIsMaterializing(false),
            },
        );
    }

    function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            void executeQuery();
        }
    }

    function selectTable(tableName: string): void {
        setSql(`SELECT *\nFROM ${tableName}\nLIMIT 50;`);
    }

    function handleSaveQuery(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        if (!savedQueryName.trim() || !sql.trim()) {
            return;
        }

        setIsSavingQuery(true);
        router.post(
            `/projects/${project.id}/sql/queries`,
            { name: savedQueryName.trim(), sql },
            {
                preserveScroll: true,
                onSuccess: () => setSavedQueryName(''),
                onFinish: () => setIsSavingQuery(false),
            },
        );
    }

    function handleDeleteSavedQuery(queryId: number): void {
        router.delete(`/sql/queries/${queryId}`, { preserveScroll: true });
    }

    return (
        <AppLayout
            title="SQL Workbench"
            description={`Projeto ${project.name} · Consultas cross-file com Apache DataFusion`}
            actions={
                <Button asChild variant="outline" size="sm">
                    <Link href={`/projects/${project.id}`}>
                        <ArrowLeft className="size-4" />
                        Voltar para Projeto
                    </Link>
                </Button>
            }
        >
            <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
                <Card className="h-fit">
                    <CardHeader className="pb-3">
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Database className="size-4 text-primary" />
                            Tabelas registradas
                        </CardTitle>
                        <CardDescription className="text-xs">
                            Clique em um dataset pronto para gerar um SELECT inicial.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        {datasets.length === 0 ? (
                            <p className="text-xs text-muted-foreground">
                                Nenhum dataset com status pronto neste projeto. Envie e processe um arquivo primeiro.
                            </p>
                        ) : (
                            datasets.map((dataset) => {
                                const columns = parseSchema(dataset.schema_json);

                                return (
                                    <div
                                        key={dataset.id}
                                        className="rounded-lg border border-border/70 bg-muted/20 p-3"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => selectTable(dataset.table_name)}
                                            className="flex w-full items-center justify-between text-left"
                                        >
                                            <span className="truncate font-mono text-xs font-semibold text-primary hover:underline">
                                                {dataset.table_name}
                                            </span>
                                            {dataset.row_count !== null ? (
                                                <Badge variant="outline" className="font-mono text-[10px]">
                                                    {dataset.row_count} rows
                                                </Badge>
                                            ) : null}
                                        </button>

                                        {columns.length > 0 ? (
                                            <div className="mt-2 flex flex-wrap gap-1">
                                                {columns.slice(0, 8).map((col) => (
                                                    <span
                                                        key={col.name}
                                                        className="rounded bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
                                                    >
                                                        {col.name}
                                                    </span>
                                                ))}
                                                {columns.length > 8 ? (
                                                    <span className="text-[10px] text-muted-foreground">
                                                        +{columns.length - 8}
                                                    </span>
                                                ) : null}
                                            </div>
                                        ) : null}
                                    </div>
                                );
                            })
                        )}
                        <div className="border-t border-border/70 pt-4">
                            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold">
                                <Bookmark className="size-3.5 text-primary" />
                                Consultas salvas
                            </div>
                            {savedQueries.length === 0 ? (
                                <p className="text-xs text-muted-foreground">Nenhuma consulta salva ainda.</p>
                            ) : (
                                <div className="space-y-1.5">
                                    {savedQueries.map((saved) => (
                                        <div
                                            key={saved.id}
                                            className="flex items-center justify-between gap-2 rounded-md border border-border/60 bg-background px-2.5 py-1.5"
                                        >
                                            <button
                                                type="button"
                                                onClick={() => setSql(saved.sql)}
                                                className="min-w-0 flex-1 truncate text-left text-xs font-medium hover:underline"
                                            >
                                                {saved.name}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteSavedQuery(saved.id)}
                                                className="text-muted-foreground hover:text-destructive"
                                                aria-label={`Remover ${saved.name}`}
                                            >
                                                <Trash2 className="size-3.5" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>

                <div className="space-y-6">
                    <Card>
                        <CardHeader className="pb-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <CardTitle className="flex items-center gap-2 text-lg">
                                    <Terminal className="size-5 text-primary" />
                                    Editor SQL Colunar
                                </CardTitle>
                                <Badge variant="secondary">Ctrl/Cmd + Enter para executar</Badge>
                            </div>
                            <CardDescription>
                                Suporta JOIN, GROUP BY, CTEs (WITH) e window functions entre qualquer dataset pronto do
                                projeto.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <textarea
                                value={sql}
                                onChange={(event) => setSql(event.target.value)}
                                onKeyDown={handleKeyDown}
                                rows={8}
                                spellCheck={false}
                                className="w-full rounded-lg border border-input bg-muted/30 p-3 font-mono text-sm leading-relaxed text-foreground outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                placeholder="SELECT * FROM meu_dataset LIMIT 50;"
                            />

                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <Button
                                    type="button"
                                    onClick={() => void executeQuery()}
                                    disabled={isExecuting || datasets.length === 0}
                                >
                                    <Play className="size-4" />
                                    {isExecuting ? 'Executando...' : 'Executar SQL'}
                                </Button>

                                <div className="flex flex-wrap items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={isExporting || datasets.length === 0}
                                        onClick={() => void exportQuery('csv')}
                                    >
                                        <Download className="size-4" />
                                        CSV
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={isExporting || datasets.length === 0}
                                        onClick={() => void exportQuery('json')}
                                    >
                                        <Download className="size-4" />
                                        JSON
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={isExporting || datasets.length === 0}
                                        onClick={() => void exportQuery('parquet')}
                                    >
                                        <Download className="size-4" />
                                        Parquet
                                    </Button>
                                </div>
                            </div>

                            {errorMessage ? (
                                <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                                    {errorMessage}
                                </div>
                            ) : null}
                        </CardContent>
                    </Card>

                    {datasets.length > 0 ? (
                        <div className="grid gap-4 md:grid-cols-2">
                            <Card>
                                <CardHeader className="pb-3">
                                    <CardTitle className="flex items-center gap-2 text-base">
                                        <Bookmark className="size-4 text-primary" />
                                        Salvar consulta no projeto
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <form onSubmit={handleSaveQuery} className="flex flex-wrap items-end gap-3">
                                        <div className="min-w-[180px] flex-1 space-y-1.5">
                                            <Label htmlFor="saved-query-name">Nome da consulta</Label>
                                            <Input
                                                id="saved-query-name"
                                                type="text"
                                                value={savedQueryName}
                                                onChange={(event) => setSavedQueryName(event.target.value)}
                                                placeholder="Ex: Top regiões por receita"
                                                required
                                            />
                                        </div>
                                        <Button type="submit" variant="outline" disabled={isSavingQuery}>
                                            <Bookmark className="size-4" />
                                            {isSavingQuery ? 'Salvando...' : 'Salvar'}
                                        </Button>
                                    </form>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="pb-3">
                                    <CardTitle className="flex items-center gap-2 text-base">
                                        <Layers className="size-4 text-primary" />
                                        Materializar como Dataset (Parquet Zstd)
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <form onSubmit={handleMaterialize} className="flex flex-wrap items-end gap-3">
                                        <div className="min-w-[180px] flex-1 space-y-1.5">
                                            <Label htmlFor="materialize-name">Nome do dataset derivado</Label>
                                            <Input
                                                id="materialize-name"
                                                type="text"
                                                value={materializeName}
                                                onChange={(event) => setMaterializeName(event.target.value)}
                                                placeholder="Ex: resumo_vendas_regiao"
                                                required
                                            />
                                        </div>
                                        <Button type="submit" variant="secondary" disabled={isMaterializing}>
                                            <Sparkles className="size-4" />
                                            {isMaterializing ? 'Materializando...' : 'Materializar'}
                                        </Button>
                                    </form>
                                </CardContent>
                            </Card>
                        </div>
                    ) : null}

                    {result ? (
                        <Card>
                            <CardHeader className="pb-3">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="space-y-1">
                                        <CardTitle className="flex items-center gap-2 text-lg">
                                            <Table2 className="size-5 text-primary" />
                                            Resultados da Consulta
                                        </CardTitle>
                                        <CardDescription>
                                            {result.total_rows} linha(s) retornada(s) em {result.execution_ms} ms
                                            {result.truncated ? ' (exibindo as primeiras 500 linhas)' : ''}
                                        </CardDescription>
                                    </div>

                                    <div className="flex items-center gap-1 rounded-lg border border-border/70 p-1">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant={activeTab === 'rows' ? 'default' : 'ghost'}
                                            onClick={() => setActiveTab('rows')}
                                        >
                                            Tabela
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant={activeTab === 'explain' ? 'default' : 'ghost'}
                                            onClick={() => setActiveTab('explain')}
                                        >
                                            EXPLAIN Plan
                                        </Button>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent>
                                {activeTab === 'rows' ? (
                                    result.columns.length === 0 ? (
                                        <p className="text-sm text-muted-foreground">Consulta sem colunas.</p>
                                    ) : (
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left text-xs">
                                                <thead>
                                                    <tr className="border-b border-border/70 text-muted-foreground">
                                                        {result.columns.map((column) => (
                                                            <th
                                                                key={column}
                                                                className="px-3 py-2 font-mono font-semibold"
                                                            >
                                                                {column}
                                                            </th>
                                                        ))}
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-border/50">
                                                    {result.rows.map((row, rowIndex) => (
                                                        <tr key={rowIndex} className="hover:bg-muted/30">
                                                            {row.map((cell, colIndex) => (
                                                                <td
                                                                    key={colIndex}
                                                                    className="px-3 py-2 font-mono whitespace-nowrap"
                                                                >
                                                                    {cell === null ? (
                                                                        <span className="italic text-muted-foreground">
                                                                            NULL
                                                                        </span>
                                                                    ) : (
                                                                        cell
                                                                    )}
                                                                </td>
                                                            ))}
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )
                                ) : (
                                    <pre className="overflow-x-auto rounded-lg border border-border/60 bg-muted/40 p-4 font-mono text-xs leading-relaxed">
                                        <code>
                                            {result.explain_plan || 'Plano EXPLAIN não disponível para esta instrução.'}
                                        </code>
                                    </pre>
                                )}
                            </CardContent>
                        </Card>
                    ) : null}
                </div>
            </div>
        </AppLayout>
    );
}
