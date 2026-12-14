use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::models::{Dataset, Project, ProjectPolicy, User};

#[laravel::input(fills = Project)]
#[validate(authenticated)]
pub struct StoreProject {
    #[validate(required, max_length(120))]
    name: String,
    #[validate(max_length(1000))]
    description: Option<String>,
}

#[laravel::input(fills = Project)]
#[validate(authenticated)]
pub struct UpdateProject {
    #[validate(required, max_length(120))]
    name: String,
    #[validate(max_length(1000))]
    description: Option<String>,
}

pub async fn index(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let projects = Project::query()
        .filter(Project::user_id.eq(user.id))
        .order_by(Project::updated_at.desc())
        .get()
        .await?;

    Ok(inertia::render("projects/Index", props! { projects }))
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<StoreProject>,
) -> laravel::Result<Redirect> {
    let project = create!(Project {
        user_id: user.id,
        ..form
    })
    .await?;

    Ok(redirect!(show, project.id).with("status", "Projeto criado com sucesso."))
}

pub async fn show(
    Authenticated(user): Authenticated<User>,
    project: Project,
) -> laravel::Result<Page> {
    user.authorize(ProjectPolicy::view, &project).await?;

    let datasets = Dataset::query()
        .filter(Dataset::project_id.eq(project.id))
        .order_by(Dataset::created_at.desc())
        .get()
        .await?;

    Ok(inertia::render("projects/Show", props! { project, datasets }))
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    mut project: Project,
    Valid(form): Valid<UpdateProject>,
) -> laravel::Result<Redirect> {
    user.authorize(ProjectPolicy::update, &project).await?;

    update!(project { ..form }).await?;

    Ok(redirect!(show, project.id).with("status", "Projeto atualizado com sucesso."))
}

pub async fn destroy(
    Authenticated(user): Authenticated<User>,
    project: Project,
) -> laravel::Result<Redirect> {
    user.authorize(ProjectPolicy::delete, &project).await?;

    project.delete().await?;

    Ok(redirect!(index).with("status", "Projeto removido com sucesso."))
}
