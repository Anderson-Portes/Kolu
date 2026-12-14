use std::collections::HashSet;
use std::fs::File;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Instant;

use arrow::array::RecordBatch;
use arrow::csv::WriterBuilder as CsvWriterBuilder;
use arrow::datatypes::SchemaRef;
use arrow::json::LineDelimitedWriter;
use arrow::util::display::array_value_to_string;
use datafusion::prelude::{ParquetReadOptions, SessionContext};
use parquet::arrow::ArrowWriter;
use parquet::basic::{Compression, ZstdLevel};
use parquet::file::properties::WriterProperties;
use serde::Serialize;

use crate::services::dataset_ingestion::{ColumnSchemaInfo, IngestionResult};
use crate::services::dataset_profiler;

const MAX_RESULT_ROWS: usize = 500;

#[derive(Debug, Serialize)]
pub struct QueryExecutionResult {
    pub columns: Vec<String>,
    pub rows: Vec<Vec<Option<String>>>,
    pub total_rows: usize,
    pub truncated: bool,
    pub execution_ms: u64,
    pub explain_plan: String,
}

#[derive(Debug)]
pub struct ExportedQuery {
    pub bytes: Vec<u8>,
    pub content_type: &'static str,
    pub extension: &'static str,
}

#[derive(Debug, thiserror::Error)]
pub enum SqlWorkbenchError {
    #[error("SQL query cannot be empty")]
    EmptyQuery,
    #[error("unsupported export format: {0}")]
    UnsupportedExportFormat(String),
    #[error("datafusion error: {0}")]
    DataFusion(#[from] datafusion::error::DataFusionError),
    #[error("arrow error: {0}")]
    Arrow(#[from] arrow::error::ArrowError),
    #[error("parquet error: {0}")]
    Parquet(#[from] parquet::errors::ParquetError),
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),
    #[error("json error: {0}")]
    SerdeJson(#[from] serde_json::Error),
}

pub fn sanitize_table_name(name: &str) -> String {
    let mut sanitized = String::with_capacity(name.len());
    let mut prev_underscore = false;

    for ch in name.chars() {
        if ch.is_ascii_alphanumeric() {
            sanitized.push(ch.to_ascii_lowercase());
            prev_underscore = false;
        } else if !prev_underscore && !sanitized.is_empty() {
            sanitized.push('_');
            prev_underscore = true;
        }
    }

    while sanitized.ends_with('_') {
        sanitized.pop();
    }

    if sanitized.is_empty() {
        return "dataset".to_string();
    }

    if sanitized
        .chars()
        .next()
        .is_some_and(|ch| ch.is_ascii_digit())
    {
        return format!("t_{sanitized}");
    }

    sanitized
}

pub fn assign_unique_table_names(items: &[(u64, String)]) -> Vec<(u64, String)> {
    let mut used = HashSet::new();
    let mut result = Vec::with_capacity(items.len());

    for (id, raw_name) in items {
        let base = sanitize_table_name(raw_name);
        let name = if used.insert(base.clone()) {
            base
        } else {
            let unique = format!("{base}_{id}");
            used.insert(unique.clone());
            unique
        };
        result.push((*id, name));
    }

    result
}

pub async fn execute_sql(
    tables: Vec<(String, PathBuf)>,
    sql: &str,
) -> Result<QueryExecutionResult, SqlWorkbenchError> {
    let trimmed = normalize_sql(sql)?;
    let ctx = create_context(&tables).await?;

    let started = Instant::now();
    let df = ctx.sql(trimmed).await?;
    let schema: SchemaRef = Arc::new(df.schema().as_arrow().clone());
    let batches = df.collect().await?;
    let execution_ms = u64::try_from(started.elapsed().as_millis()).unwrap_or(u64::MAX);

    let columns: Vec<String> = schema
        .fields()
        .iter()
        .map(|field| field.name().clone())
        .collect();

    let mut total_rows = 0usize;
    let mut rows = Vec::new();

    for batch in &batches {
        total_rows += batch.num_rows();
        for row_idx in 0..batch.num_rows() {
            if rows.len() >= MAX_RESULT_ROWS {
                continue;
            }
            let mut row_values = Vec::with_capacity(batch.num_columns());
            for col_idx in 0..batch.num_columns() {
                let col = batch.column(col_idx);
                if col.is_null(row_idx) {
                    row_values.push(None);
                } else {
                    row_values.push(array_value_to_string(col.as_ref(), row_idx).ok());
                }
            }
            rows.push(row_values);
        }
    }

    let explain_plan = build_explain_plan(&ctx, trimmed).await;

    Ok(QueryExecutionResult {
        columns,
        rows,
        total_rows,
        truncated: total_rows > MAX_RESULT_ROWS,
        execution_ms,
        explain_plan,
    })
}

pub async fn export_sql(
    tables: Vec<(String, PathBuf)>,
    sql: &str,
    format: &str,
) -> Result<ExportedQuery, SqlWorkbenchError> {
    let trimmed = normalize_sql(sql)?;
    let ctx = create_context(&tables).await?;
    let df = ctx.sql(trimmed).await?;
    let schema: SchemaRef = Arc::new(df.schema().as_arrow().clone());
    let batches = df.collect().await?;

    match format {
        "csv" => export_csv(&batches),
        "json" => export_json(&batches),
        "parquet" => export_parquet(schema, &batches),
        other => Err(SqlWorkbenchError::UnsupportedExportFormat(
            other.to_string(),
        )),
    }
}

pub async fn materialize_sql(
    tables: Vec<(String, PathBuf)>,
    sql: &str,
    target_parquet: &Path,
) -> Result<IngestionResult, SqlWorkbenchError> {
    let trimmed = normalize_sql(sql)?;
    let ctx = create_context(&tables).await?;
    let df = ctx.sql(trimmed).await?;
    let schema: SchemaRef = Arc::new(df.schema().as_arrow().clone());
    let batches = df.collect().await?;

    let output_file = File::create(target_parquet)?;
    let props = WriterProperties::builder()
        .set_compression(Compression::ZSTD(ZstdLevel::default()))
        .build();
    let mut writer = ArrowWriter::try_new(output_file, schema.clone(), Some(props))?;

    let mut row_count: i64 = 0;
    for batch in &batches {
        row_count += i64::try_from(batch.num_rows()).unwrap_or(i64::MAX);
        writer.write(batch)?;
    }
    writer.close()?;

    let parquet_size_bytes =
        i64::try_from(std::fs::metadata(target_parquet)?.len()).unwrap_or(i64::MAX);
    let column_count = i64::try_from(schema.fields().len()).unwrap_or(i64::MAX);
    let columns: Vec<ColumnSchemaInfo> = schema
        .fields()
        .iter()
        .map(|field| ColumnSchemaInfo {
            name: field.name().clone(),
            data_type: field.data_type().to_string(),
            nullable: field.is_nullable(),
        })
        .collect();
    let schema_json = serde_json::to_string(&columns)?;
    let profiling = dataset_profiler::profile_batches(&schema, &batches)?;

    Ok(IngestionResult {
        parquet_size_bytes,
        row_count,
        column_count,
        schema_json,
        profile_json: profiling.profile_json,
        preview_json: profiling.preview_json,
    })
}

fn normalize_sql(sql: &str) -> Result<&str, SqlWorkbenchError> {
    let trimmed = sql.trim().trim_end_matches(';').trim();
    if trimmed.is_empty() {
        return Err(SqlWorkbenchError::EmptyQuery);
    }
    Ok(trimmed)
}

async fn create_context(
    tables: &[(String, PathBuf)],
) -> Result<SessionContext, SqlWorkbenchError> {
    let ctx = SessionContext::new();
    for (name, path) in tables {
        let path_str = path.to_string_lossy();
        ctx.register_parquet(name, path_str.as_ref(), ParquetReadOptions::default())
            .await?;
    }
    Ok(ctx)
}

async fn build_explain_plan(ctx: &SessionContext, sql: &str) -> String {
    let upper = sql.to_ascii_uppercase();
    if upper.starts_with("EXPLAIN") {
        return String::new();
    }

    let explain_sql = format!("EXPLAIN {sql}");
    let Ok(df) = ctx.sql(&explain_sql).await else {
        return String::new();
    };
    let Ok(batches) = df.collect().await else {
        return String::new();
    };

    let mut sections = Vec::new();
    for batch in batches {
        if batch.num_columns() < 2 {
            continue;
        }
        for row_idx in 0..batch.num_rows() {
            let plan_type = array_value_to_string(batch.column(0).as_ref(), row_idx)
                .unwrap_or_default();
            let plan_body = array_value_to_string(batch.column(1).as_ref(), row_idx)
                .unwrap_or_default();
            sections.push(format!("=== {plan_type} ===\n{plan_body}"));
        }
    }

    sections.join("\n\n")
}

fn export_csv(batches: &[RecordBatch]) -> Result<ExportedQuery, SqlWorkbenchError> {
    let mut bytes = Vec::new();
    {
        let mut writer = CsvWriterBuilder::new().with_header(true).build(&mut bytes);
        for batch in batches {
            writer.write(batch)?;
        }
    }
    Ok(ExportedQuery {
        bytes,
        content_type: "text/csv; charset=utf-8",
        extension: "csv",
    })
}

fn export_json(batches: &[RecordBatch]) -> Result<ExportedQuery, SqlWorkbenchError> {
    let mut bytes = Vec::new();
    {
        let mut writer = LineDelimitedWriter::new(&mut bytes);
        let refs: Vec<&RecordBatch> = batches.iter().collect();
        writer.write_batches(&refs)?;
        writer.finish()?;
    }
    Ok(ExportedQuery {
        bytes,
        content_type: "application/x-ndjson; charset=utf-8",
        extension: "ndjson",
    })
}

fn export_parquet(
    schema: SchemaRef,
    batches: &[RecordBatch],
) -> Result<ExportedQuery, SqlWorkbenchError> {
    let mut bytes = Vec::new();
    {
        let props = WriterProperties::builder()
            .set_compression(Compression::ZSTD(ZstdLevel::default()))
            .build();
        let mut writer = ArrowWriter::try_new(&mut bytes, schema, Some(props))?;
        for batch in batches {
            writer.write(batch)?;
        }
        writer.close()?;
    }
    Ok(ExportedQuery {
        bytes,
        content_type: "application/vnd.apache.parquet",
        extension: "parquet",
    })
}

