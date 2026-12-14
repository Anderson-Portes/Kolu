use std::fs::File;
use std::io::{BufReader, Seek};
use std::path::Path;
use std::sync::Arc;

use arrow::array::{ArrayRef, RecordBatch, StringArray};
use arrow::csv::reader::Format as CsvFormat;
use arrow::csv::ReaderBuilder as CsvReaderBuilder;
use arrow::datatypes::{DataType as ArrowDataType, Field, Schema, SchemaRef};
use arrow::json::ReaderBuilder as JsonReaderBuilder;
use arrow::json::reader::infer_json_schema;
use calamine::{Data, Reader, open_workbook_auto};
use parquet::arrow::ArrowWriter;
use parquet::arrow::arrow_reader::ParquetRecordBatchReaderBuilder;
use parquet::basic::{Compression, ZstdLevel};
use parquet::file::properties::WriterProperties;
use serde::Serialize;

use crate::services::dataset_profiler;

#[derive(Debug, Serialize)]
pub struct ColumnSchemaInfo {
    pub name: String,
    pub data_type: String,
    pub nullable: bool,
}

#[derive(Debug)]
pub struct IngestionResult {
    pub parquet_size_bytes: i64,
    pub row_count: i64,
    pub column_count: i64,
    pub schema_json: String,
    pub profile_json: String,
    pub preview_json: String,
}

#[derive(Debug, thiserror::Error)]
pub enum IngestionError {
    #[error("unsupported dataset format: {0}")]
    UnsupportedFormat(String),
    #[error("excel error: {0}")]
    Excel(String),
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),
    #[error("arrow error: {0}")]
    Arrow(#[from] arrow::error::ArrowError),
    #[error("parquet error: {0}")]
    Parquet(#[from] parquet::errors::ParquetError),
    #[error("json serialization error: {0}")]
    SerdeJson(#[from] serde_json::Error),
}

pub fn ingest_to_parquet(
    source_path: &Path,
    target_path: &Path,
    source_format: &str,
) -> Result<IngestionResult, IngestionError> {
    let (schema, batches) = match source_format {
        "csv" => read_csv_batches(source_path)?,
        "json" | "ndjson" => read_json_batches(source_path)?,
        "parquet" => read_parquet_batches(source_path)?,
        "xlsx" => read_xlsx_batches(source_path)?,
        other => return Err(IngestionError::UnsupportedFormat(other.to_string())),
    };

    let output_file = File::create(target_path)?;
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

    let parquet_size_bytes = i64::try_from(std::fs::metadata(target_path)?.len()).unwrap_or(i64::MAX);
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

fn read_csv_batches(path: &Path) -> Result<(SchemaRef, Vec<RecordBatch>), IngestionError> {
    let mut file = File::open(path)?;
    let (schema, _) = CsvFormat::default()
        .with_header(true)
        .infer_schema(&mut file, Some(1024))?;
    file.rewind()?;

    let schema_ref = Arc::new(schema);
    let reader = CsvReaderBuilder::new(schema_ref.clone())
        .with_header(true)
        .build(file)?;
    let batches = reader.collect::<Result<Vec<_>, _>>()?;

    Ok((schema_ref, batches))
}

fn read_json_batches(path: &Path) -> Result<(SchemaRef, Vec<RecordBatch>), IngestionError> {
    let file = File::open(path)?;
    let mut buf_reader = BufReader::new(file);
    let (schema, _) = infer_json_schema(&mut buf_reader, Some(1024))?;
    buf_reader.rewind()?;

    let schema_ref = Arc::new(schema);
    let reader = JsonReaderBuilder::new(schema_ref.clone()).build(buf_reader)?;
    let batches = reader.collect::<Result<Vec<_>, _>>()?;

    Ok((schema_ref, batches))
}

fn read_parquet_batches(path: &Path) -> Result<(SchemaRef, Vec<RecordBatch>), IngestionError> {
    let file = File::open(path)?;
    let builder = ParquetRecordBatchReaderBuilder::try_new(file)?;
    let schema_ref = builder.schema().clone();
    let reader = builder.build()?;
    let batches = reader.collect::<Result<Vec<_>, _>>()?;

    Ok((schema_ref, batches))
}

fn read_xlsx_batches(path: &Path) -> Result<(SchemaRef, Vec<RecordBatch>), IngestionError> {
    let mut workbook = open_workbook_auto(path).map_err(|err| IngestionError::Excel(err.to_string()))?;
    let sheet_name = workbook
        .sheet_names()
        .first()
        .cloned()
        .ok_or_else(|| IngestionError::Excel("workbook has no worksheets".to_string()))?;

    let range = workbook
        .worksheet_range(&sheet_name)
        .map_err(|err| IngestionError::Excel(err.to_string()))?;

    let mut rows_iter = range.rows();
    let Some(header_row) = rows_iter.next() else {
        return Err(IngestionError::Excel("worksheet is empty".to_string()));
    };

    let col_count = header_row.len();
    let fields: Vec<Field> = header_row
        .iter()
        .enumerate()
        .map(|(idx, cell)| {
            let name = cell_to_option_string(cell)
                .map(|value| value.trim().to_string())
                .filter(|value| !value.is_empty())
                .unwrap_or_else(|| format!("column_{}", idx + 1));
            Field::new(name, ArrowDataType::Utf8, true)
        })
        .collect();

    let mut columns: Vec<Vec<Option<String>>> = vec![Vec::new(); col_count];
    let mut data_row_count = 0usize;

    for row in rows_iter {
        data_row_count += 1;
        for (col_idx, col_vec) in columns.iter_mut().enumerate() {
            let val = row.get(col_idx).and_then(cell_to_option_string);
            col_vec.push(val);
        }
    }

    let schema_ref = Arc::new(Schema::new(fields));
    if data_row_count == 0 {
        return Ok((schema_ref, Vec::new()));
    }

    let arrays: Vec<ArrayRef> = columns
        .into_iter()
        .map(|col_vec| Arc::new(StringArray::from(col_vec)) as ArrayRef)
        .collect();
    let batch = RecordBatch::try_new(schema_ref.clone(), arrays)?;

    Ok((schema_ref, vec![batch]))
}

fn cell_to_option_string(cell: &Data) -> Option<String> {
    match cell {
        Data::Empty => None,
        Data::String(value) => Some(value.clone()),
        Data::Int(value) => Some(value.to_string()),
        Data::Float(value) => Some(value.to_string()),
        Data::Bool(value) => Some(value.to_string()),
        Data::DateTime(value) => Some(value.to_string()),
        Data::DateTimeIso(value) | Data::DurationIso(value) => Some(value.clone()),
        Data::Error(err) => Some(format!("{err:?}")),
    }
}

