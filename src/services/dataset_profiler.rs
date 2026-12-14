use std::collections::HashMap;

use arrow::array::{
    Array, Float32Array, Float64Array, Int8Array, Int16Array, Int32Array, Int64Array, RecordBatch,
    UInt8Array, UInt16Array, UInt32Array, UInt64Array,
};
use arrow::datatypes::{DataType, SchemaRef};
use arrow::util::display::array_value_to_string;
use serde::Serialize;

const MAX_PREVIEW_ROWS: usize = 25;
const MAX_TOP_VALUES: usize = 5;

#[derive(Debug, Serialize)]
pub struct TopValue {
    pub value: String,
    pub count: u64,
}

#[derive(Debug, Serialize)]
pub struct ColumnProfile {
    pub name: String,
    pub data_type: String,
    pub nullable: bool,
    pub total_count: u64,
    pub null_count: u64,
    pub null_percentage: f64,
    pub distinct_count: u64,
    pub min_value: Option<String>,
    pub max_value: Option<String>,
    pub mean_value: Option<f64>,
    pub top_values: Vec<TopValue>,
}

#[derive(Debug, Serialize)]
pub struct DatasetPreview {
    pub columns: Vec<String>,
    pub rows: Vec<Vec<Option<String>>>,
}

#[derive(Debug)]
pub struct ProfilingOutput {
    pub profile_json: String,
    pub preview_json: String,
}

pub fn profile_batches(
    schema: &SchemaRef,
    batches: &[RecordBatch],
) -> Result<ProfilingOutput, serde_json::Error> {
    let mut profiles = Vec::with_capacity(schema.fields().len());

    for (col_idx, field) in schema.fields().iter().enumerate() {
        profiles.push(profile_column(col_idx, field, batches));
    }

    let preview = extract_preview(schema, batches);

    Ok(ProfilingOutput {
        profile_json: serde_json::to_string(&profiles)?,
        preview_json: serde_json::to_string(&preview)?,
    })
}

fn profile_column(
    col_idx: usize,
    field: &arrow::datatypes::Field,
    batches: &[RecordBatch],
) -> ColumnProfile {
    let mut total_count: u64 = 0;
    let mut null_count: u64 = 0;
    let mut counts: HashMap<String, u64> = HashMap::new();
    let mut numeric_stats = NumericAccumulator::default();
    let mut text_min: Option<String> = None;
    let mut text_max: Option<String> = None;

    let is_numeric = is_numeric_type(field.data_type());

    for batch in batches {
        let column = batch.column(col_idx);
        let len = column.len();
        total_count += u64::try_from(len).unwrap_or(u64::MAX);
        null_count += u64::try_from(column.null_count()).unwrap_or(u64::MAX);

        for row in 0..len {
            if column.is_null(row) {
                continue;
            }

            if is_numeric && let Some(val) = numeric_value_at(column.as_ref(), row) {
                numeric_stats.push(val);
            }

            if let Ok(text) = array_value_to_string(column.as_ref(), row) {
                *counts.entry(text.clone()).or_insert(0) += 1;
                if !is_numeric {
                    update_text_bounds(&mut text_min, &mut text_max, text);
                }
            }
        }
    }

    let null_percentage = if total_count == 0 {
        0.0
    } else {
        ((null_count as f64 / total_count as f64) * 10_000.0).round() / 100.0
    };

    let distinct_count = u64::try_from(counts.len()).unwrap_or(u64::MAX);

    let mut top_values: Vec<TopValue> = counts
        .into_iter()
        .map(|(value, count)| TopValue { value, count })
        .collect();
    top_values.sort_by(|a, b| b.count.cmp(&a.count).then_with(|| a.value.cmp(&b.value)));
    top_values.truncate(MAX_TOP_VALUES);

    let (min_value, max_value, mean_value) = if is_numeric {
        numeric_stats.finish()
    } else {
        (text_min, text_max, None)
    };

    ColumnProfile {
        name: field.name().clone(),
        data_type: field.data_type().to_string(),
        nullable: field.is_nullable(),
        total_count,
        null_count,
        null_percentage,
        distinct_count,
        min_value,
        max_value,
        mean_value,
        top_values,
    }
}

fn extract_preview(schema: &SchemaRef, batches: &[RecordBatch]) -> DatasetPreview {
    let columns = schema
        .fields()
        .iter()
        .map(|field| field.name().clone())
        .collect::<Vec<_>>();
    let mut rows = Vec::new();

    for batch in batches {
        for row_idx in 0..batch.num_rows() {
            if rows.len() >= MAX_PREVIEW_ROWS {
                return DatasetPreview { columns, rows };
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

    DatasetPreview { columns, rows }
}

fn is_numeric_type(data_type: &DataType) -> bool {
    matches!(
        data_type,
        DataType::Int8
            | DataType::Int16
            | DataType::Int32
            | DataType::Int64
            | DataType::UInt8
            | DataType::UInt16
            | DataType::UInt32
            | DataType::UInt64
            | DataType::Float32
            | DataType::Float64
    )
}

fn numeric_value_at(column: &dyn Array, row: usize) -> Option<f64> {
    match column.data_type() {
        DataType::Int8 => column
            .as_any()
            .downcast_ref::<Int8Array>()
            .map(|a| f64::from(a.value(row))),
        DataType::Int16 => column
            .as_any()
            .downcast_ref::<Int16Array>()
            .map(|a| f64::from(a.value(row))),
        DataType::Int32 => column
            .as_any()
            .downcast_ref::<Int32Array>()
            .map(|a| f64::from(a.value(row))),
        DataType::Int64 => column
            .as_any()
            .downcast_ref::<Int64Array>()
            .map(|a| a.value(row) as f64),
        DataType::UInt8 => column
            .as_any()
            .downcast_ref::<UInt8Array>()
            .map(|a| f64::from(a.value(row))),
        DataType::UInt16 => column
            .as_any()
            .downcast_ref::<UInt16Array>()
            .map(|a| f64::from(a.value(row))),
        DataType::UInt32 => column
            .as_any()
            .downcast_ref::<UInt32Array>()
            .map(|a| f64::from(a.value(row))),
        DataType::UInt64 => column
            .as_any()
            .downcast_ref::<UInt64Array>()
            .map(|a| a.value(row) as f64),
        DataType::Float32 => column
            .as_any()
            .downcast_ref::<Float32Array>()
            .map(|a| f64::from(a.value(row)))
            .filter(|v| v.is_finite()),
        DataType::Float64 => column
            .as_any()
            .downcast_ref::<Float64Array>()
            .map(|a| a.value(row))
            .filter(|v| v.is_finite()),
        _ => None,
    }
}

fn update_text_bounds(min: &mut Option<String>, max: &mut Option<String>, value: String) {
    if min.as_ref().is_none_or(|current| value < *current) {
        *min = Some(value.clone());
    }
    if max.as_ref().is_none_or(|current| value > *current) {
        *max = Some(value);
    }
}

#[derive(Default)]
struct NumericAccumulator {
    count: u64,
    sum: f64,
    min: Option<f64>,
    max: Option<f64>,
}

impl NumericAccumulator {
    fn push(&mut self, value: f64) {
        self.count += 1;
        self.sum += value;
        if self.min.is_none_or(|current| value < current) {
            self.min = Some(value);
        }
        if self.max.is_none_or(|current| value > current) {
            self.max = Some(value);
        }
    }

    fn finish(self) -> (Option<String>, Option<String>, Option<f64>) {
        if self.count == 0 {
            return (None, None, None);
        }
        let mean = ((self.sum / self.count as f64) * 10_000.0).round() / 10_000.0;
        (
            self.min.map(|v| format!("{v}")),
            self.max.map(|v| format!("{v}")),
            Some(mean),
        )
    }
}

