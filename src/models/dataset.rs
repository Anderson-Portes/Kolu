use laravel::auth::policy;
use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::models::{Project, User};

#[model]
pub struct Dataset {
    pub id: u64,
    pub project_id: u64,
    pub user_id: u64,
    pub name: String,
    pub original_filename: String,
    pub source_format: String,
    pub status: String,
    pub source_path: String,
    pub parquet_path: Option<String>,
    pub file_size_bytes: i64,
    pub parquet_size_bytes: Option<i64>,
    pub row_count: Option<i64>,
    pub column_count: Option<i64>,
    pub schema_json: Option<String>,
    pub profile_json: Option<String>,
    pub preview_json: Option<String>,
    pub error_message: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub project: BelongsTo<Project>,
    #[belongs_to]
    pub user: BelongsTo<User>,
}

#[factory(Dataset)]
pub struct DatasetFactory;

impl DatasetFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Dataset> {
        create!(Dataset {
            project: Project::factory(),
            user: User::factory(),
            name: fake.words(2),
            original_filename: "sample.csv".to_string(),
            source_format: "csv".to_string(),
            status: "pending".to_string(),
            source_path: "datasets/1/raw/sample.csv".to_string(),
            file_size_bytes: 128,
        })
    }
}

pub struct DatasetPolicy;

#[policy]
impl DatasetPolicy {
    pub fn view(user: &User, dataset: &Dataset) -> bool {
        Self::owns(user, dataset)
    }

    pub fn delete(user: &User, dataset: &Dataset) -> bool {
        Self::owns(user, dataset)
    }
}

impl DatasetPolicy {
    fn owns(user: &User, dataset: &Dataset) -> bool {
        user.id == dataset.user_id
    }
}

