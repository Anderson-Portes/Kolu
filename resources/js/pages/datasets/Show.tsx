import { Link, router } from '@inertiajs/react';
import { ArrowLeft, BarChart3, Database, FileSpreadsheet, RotateCw, Table2, Trash2 } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/AppLayout';
import type { ColumnProfile, Dataset, DatasetColumnSchema, DatasetPreview, Project } from '@/types';

interface DatasetShowProps {
    dataset: Dataset;
    project: Project;
}

const DATASET_STATUS_META: Record<
    string,
    { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }
> = {
    pending: { label: 'Na fila', variant: 'outline' },
    processing: { label: 'Processando', variant: 'secondary' },
    ready: { label: 'Parquet Zstd pronto', variant: 'default' },
    failed: { label: 'Falhou', variant: 'destructive' },
};

function formatBytes(bytes: number | null): string {
    if (bytes === null) {
        return '—';
    }
    if (bytes < 1024) {
        return `${bytes} B`;
    }
    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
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

function parseProfiles(profileJson: string | null): ColumnProfile[] {
    if (!profileJson) {
        return [];
    }

    try {
        const parsed: unknown = JSON.parse(profileJson);
        if (!Array.isArray(parsed)) {
            return [];
        }
        return parsed.filter(
            (item): item is ColumnProfile =>
                typeof item === 'object' &&
                item !== null &&
                'name' in item &&
                'data_type' in item &&
                'distinct_count' in item,
        );
    } catch {
        return [];
    }
}

function parsePreview(previewJson: string | null): DatasetPreview | null {
    if (!previewJson) {
        return null;
    }

    try {
        const parsed: unknown = JSON.parse(previewJson);
        if (typeof parsed !== 'object' || parsed === null || !('columns' in parsed) || !('rows' in parsed)) {
            return null;
        }
        const candidate = parsed as { columns: unknown; rows: unknown };
        if (!Array.isArray(candidate.columns) || !Array.isArray(candidate.rows)) {
            return null;
        }
        return parsed as DatasetPreview;
    } catch {
        return null;
    }
}

export default function DatasetShow({ dataset, project }: DatasetShowProps) {
    const columns = parseSchema(dataset.schema_json);
    const profiles = parseProfiles(dataset.profile_json);
    const preview = parsePreview(dataset.preview_json);
    const statusMeta = DATASET_STATUS_META[dataset.status] ?? {
        label: dataset.status,
        variant: 'outline' as const,
    };

    function handleRetry(): void {
        router.post(`/datasets/${dataset.id}/retry`);
    }

    function handleDelete(): void {
        if (!window.confirm(`Remover o dataset "${dataset.name}"?`)) {
            return;
        }

        router.delete(`/datasets/${dataset.id}`);
    }

    return (
        <AppLayout
            title={dataset.name}
            description={`Projeto ${project.name} · ${dataset.original_filename}`}
            actions={
                <div className="flex items-center gap-2">
                    <Button asChild variant="outline" size="sm">
                        <Link href={`/projects/${project.id}`}>
                            <ArrowLeft className="size-4" />
                            Voltar para Projeto
                        </Link>
                    </Button>
                    {dataset.status === 'failed' ? (
                        <Button type="button" variant="secondary" size="sm" onClick={handleRetry}>
                            <RotateCw className="size-4" />
                            Reprocessar
                        </Button>
                    ) : null}
                    <Button type="button" variant="destructive" size="sm" onClick={handleDelete}>
                        <Trash2 className="size-4" />
                        Excluir
                    </Button>
                </div>
            }
        >
            {dataset.error_message ? (
                <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                    Falha na ingestão: {dataset.error_message}
                </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                    <CardHeader className="pb-2">
                        <CardDescription>Status</CardDescription>
                        <CardTitle>
                            <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs text-muted-foreground">
                        Formato origem: <span className="uppercase">{dataset.source_format}</span>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-2">
                        <CardDescription>Dimensões</CardDescription>
                        <CardTitle className="text-2xl">
                            {dataset.row_count !== null ? dataset.row_count : '—'}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs text-muted-foreground">
                        {dataset.column_count !== null ? `${dataset.column_count} colunas inferidas` : 'Aguardando'}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-2">
                        <CardDescription>Arquivo original</CardDescription>
                        <CardTitle className="text-2xl">{formatBytes(dataset.file_size_bytes)}</CardTitle>
                    </CardHeader>
                    <CardContent className="truncate text-xs text-muted-foreground">
                        {dataset.original_filename}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-2">
                        <CardDescription>Parquet (Zstd)</CardDescription>
                        <CardTitle className="text-2xl">{formatBytes(dataset.parquet_size_bytes)}</CardTitle>
                    </CardHeader>
                    <CardContent className="truncate text-xs text-muted-foreground">
                        {dataset.parquet_path ?? 'Conversão pendente'}
                    </CardContent>
                </Card>
            </div>

            {profiles.length > 0 ? (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-lg">
                            <BarChart3 className="size-5 text-primary" />
                            Profiling Automático de Colunas
                        </CardTitle>
                        <CardDescription>
                            Estatísticas de nulos, cardinalidade distinta, limites e valores mais frequentes.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                            {profiles.map((profile) => (
                                <div
                                    key={profile.name}
                                    className="flex flex-col justify-between space-y-3 rounded-lg border border-border/70 bg-muted/20 p-4"
                                >
                                    <div className="space-y-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="truncate font-mono text-sm font-semibold">
                                                {profile.name}
                                            </span>
                                            <Badge variant="outline" className="shrink-0 font-mono text-[11px]">
                                                {profile.data_type}
                                            </Badge>
                                        </div>
                                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                                            <span>Distintos: {profile.distinct_count}</span>
                                            <span>
                                                Nulos: {profile.null_count} ({profile.null_percentage}%)
                                            </span>
                                        </div>
                                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                            <div
                                                className="h-full bg-primary transition-all"
                                                style={{ width: `${Math.max(0, 100 - profile.null_percentage)}%` }}
                                            />
                                        </div>
                                    </div>

                                    {profile.min_value !== null || profile.max_value !== null ? (
                                        <div className="grid grid-cols-2 gap-2 rounded-md bg-background p-2 text-xs">
                                            <div className="truncate">
                                                <span className="text-muted-foreground">Mín: </span>
                                                <span className="font-mono font-medium">{profile.min_value}</span>
                                            </div>
                                            <div className="truncate">
                                                <span className="text-muted-foreground">Máx: </span>
                                                <span className="font-mono font-medium">{profile.max_value}</span>
                                            </div>
                                            {profile.mean_value !== null ? (
                                                <div className="col-span-2 truncate">
                                                    <span className="text-muted-foreground">Média: </span>
                                                    <span className="font-mono font-medium">{profile.mean_value}</span>
                                                </div>
                                            ) : null}
                                        </div>
                                    ) : null}

                                    {profile.top_values.length > 0 ? (
                                        <div className="flex flex-wrap gap-1.5">
                                            {profile.top_values.map((item) => (
                                                <Badge
                                                    key={item.value}
                                                    variant="secondary"
                                                    className="max-w-full truncate font-mono text-[11px]"
                                                >
                                                    {item.value} ({item.count})
                                                </Badge>
                                            ))}
                                        </div>
                                    ) : null}
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            ) : null}

            {preview && preview.columns.length > 0 ? (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-lg">
                            <Table2 className="size-5 text-primary" />
                            Prévia dos Dados
                        </CardTitle>
                        <CardDescription>Primeiras {preview.rows.length} linhas do dataset</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr className="border-b border-border/70 text-muted-foreground">
                                        {preview.columns.map((column) => (
                                            <th key={column} className="px-3 py-2 font-mono font-semibold">
                                                {column}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/50">
                                    {preview.rows.map((row, rowIndex) => (
                                        <tr key={rowIndex} className="hover:bg-muted/30">
                                            {row.map((cell, colIndex) => (
                                                <td key={colIndex} className="px-3 py-2 font-mono whitespace-nowrap">
                                                    {cell === null ? (
                                                        <span className="italic text-muted-foreground">NULL</span>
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
                    </CardContent>
                </Card>
            ) : null}

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                        <Database className="size-5 text-primary" />
                        Schema Apache Arrow
                    </CardTitle>
                    <CardDescription>Colunas e tipos inferidos durante a conversão para Parquet Zstd.</CardDescription>
                </CardHeader>
                <CardContent>
                    {columns.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border p-8 text-center">
                            <FileSpreadsheet className="mb-2 size-8 text-muted-foreground" />
                            <p className="text-sm text-muted-foreground">
                                {dataset.status === 'ready'
                                    ? 'Nenhuma coluna encontrada.'
                                    : 'O schema ficará disponível assim que a conversão em fila for concluída.'}
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b border-border/70 text-xs text-muted-foreground uppercase">
                                        <th className="py-2 pr-4 font-medium">Coluna</th>
                                        <th className="py-2 pr-4 font-medium">Tipo Arrow</th>
                                        <th className="py-2 font-medium">Anulável</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/50">
                                    {columns.map((column) => (
                                        <tr key={column.name}>
                                            <td className="py-2.5 pr-4 font-mono font-medium">{column.name}</td>
                                            <td className="py-2.5 pr-4">
                                                <Badge variant="outline" className="font-mono text-xs">
                                                    {column.data_type}
                                                </Badge>
                                            </td>
                                            <td className="py-2.5 text-muted-foreground">
                                                {column.nullable ? 'Sim' : 'Não'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardContent>
            </Card>
        </AppLayout>
    );
}
