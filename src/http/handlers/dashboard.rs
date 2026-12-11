use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};

use crate::models::{Project, User};

#[laravel::auth::page(home)]
pub async fn show(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let projects = Project::query()
        .filter(Project::user_id.eq(user.id))
        .order_by(Project::updated_at.desc())
        .limit(5)
        .get()
        .await?;

    let project_count = Project::query()
        .filter(Project::user_id.eq(user.id))
        .count()
        .await?;

    Ok(inertia::render(
        "Dashboard",
        props! {
            projects,
            projectCount => project_count,
        },
    ))
}
