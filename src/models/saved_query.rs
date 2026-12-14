use laravel::auth::policy;
use laravel::model::{BelongsTo, model};
use laravel::time::Timestamp;

use crate::models::{Project, User};

#[model]
pub struct SavedQuery {
    pub id: u64,
    pub project_id: u64,
    pub user_id: u64,
    pub name: String,
    pub sql: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub project: BelongsTo<Project>,
    #[belongs_to]
    pub user: BelongsTo<User>,
}

pub struct SavedQueryPolicy;

#[policy]
impl SavedQueryPolicy {
    pub fn delete(user: &User, query: &SavedQuery) -> bool {
        user.id == query.user_id
    }
}

