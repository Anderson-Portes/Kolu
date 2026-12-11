use laravel::auth::policy;
use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::models::User;

#[model]
pub struct Project {
    pub id: u64,
    pub user_id: u64,
    pub name: String,
    pub description: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub user: BelongsTo<User>,
}

#[factory(Project)]
pub struct ProjectFactory;

impl ProjectFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Project> {
        create!(Project {
            user: User::factory(),
            name: fake.words(3),
            description: Some(fake.sentence()),
        })
    }
}

pub struct ProjectPolicy;

#[policy]
impl ProjectPolicy {
    pub fn view(user: &User, project: &Project) -> bool {
        Self::owns(user, project)
    }

    pub fn update(user: &User, project: &Project) -> bool {
        Self::owns(user, project)
    }

    pub fn delete(user: &User, project: &Project) -> bool {
        Self::owns(user, project)
    }
}

impl ProjectPolicy {
    fn owns(user: &User, project: &Project) -> bool {
        user.id == project.user_id
    }
}
