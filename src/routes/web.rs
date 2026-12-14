use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::prelude::*;

use crate::http::handlers::{auth, dashboard, datasets, passwords, projects, welcome};

pub fn routes(route: &mut Router) {
    route.get("/", welcome::show);

    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/login", auth::show_login);
        route.post("/login", auth::login);
        route.get("/register", auth::show_register);
        route.post("/register", auth::register);
        route.get("/forgot-password", passwords::show_forgot_password);
        route.post("/forgot-password", passwords::send_reset_link);
        route.get("/reset-password/{token}", passwords::show_reset_password);
        route.post("/reset-password", passwords::reset_password);
    });

    route.middleware(Authenticate).group(|route| {
        route.get("/dashboard", dashboard::show);
        route.get("/projects", projects::index);
        route.post("/projects", projects::store);
        route.get("/projects/{project}", projects::show);
        route.patch("/projects/{project}", projects::update);
        route.delete("/projects/{project}", projects::destroy);
        route.post("/projects/{project}/datasets", datasets::store);
        route.get("/datasets/{dataset}", datasets::show);
        route.delete("/datasets/{dataset}", datasets::destroy);
        route.post("/logout", auth::logout);
    });

    route.fallback(async || laravel::abort(404));
}
