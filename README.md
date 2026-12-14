# Kolu

An open-source **Columnar Analytical Data Workbench** for large files (`Parquet`, `CSV`, `JSON`/`NDJSON`, and `Excel`), built to explore high-throughput data engineering in Rust and evaluate **Laravel for Rust** (`Tokio` + `Axum`) with an **Inertia.js + React + TypeScript** frontend.

## Overview & Goals

Kolu enables teams to ingest large file-based datasets without importing them into traditional row-oriented databases, run fast analytical SQL directly across multiple files, inspect execution plans, profile columns automatically, and materialize derived Parquet datasets in background queues.

Alongside its analytical capabilities, Kolu serves as a practical counterpart to **Vizu** (built with Laravel for Go) to compare ergonomics, compile-time safety, CPU-bound columnar processing, and async queue execution in **Laravel for Rust**.

## Core Features

- **Streaming File Ingestion & Parquet Optimization**: Upload `.parquet`, `.csv`, `.json`/`.ndjson`, and `.xlsx` datasets via streaming and convert them asynchronously in background jobs into Zstd-compressed **Apache Parquet** files.
- **Automatic Column Data Profiling**: Background profiling worker extracting inferred Arrow types, null percentages, distinct counts, min/max values, numeric summaries, and value distributions per column.
- **Cross-File Columnar SQL & Execution Plans**: Register multiple datasets in a unified analytical session to run `JOIN`, `GROUP BY`, CTEs, and window functions across files, complete with logical/physical **`EXPLAIN`** plan inspection and timing metrics.
- **Derived Materializations & Export**: Persist SQL query outputs as new Parquet datasets queued in the background, or export query results directly to **Parquet**, **CSV**, or **JSON**.
- **Workspace UI, Auth & Dark Mode**: User authentication, project organization, and light/dark UI themes delivered through Inertia.js, React, TypeScript, Tailwind CSS, and shadcn/ui.

## Tech Stack

- **Backend**: Rust (`1.100+`), **Laravel for Rust** (`0.3.0`, `Tokio`, `Axum`, routing, validation, ORM/migrations, background queues, cache, auth)
- **Columnar Engine**: **Apache Arrow** (`60`), **Apache Parquet** (`60` + Zstd), **Apache DataFusion** (`56`), and **Calamine** (`.xlsx`)
- **Frontend**: Inertia.js, React 19, TypeScript (strict, zero `any`), Tailwind CSS v4, shadcn/ui, Vite Plus
- **Infrastructure**: Docker & Docker Compose (`PostgreSQL 17`, `Redis 7`, `App`, `Queue Worker`, shared `app_storage` volume)

## AI Agents & Skills Workflow

This repository carries a standardized `.agents/` setup for architecture validation, code review, refactoring, testing, and scaffolding:

- **`.agents/rules/coding-standards.md`** — Always-on standards for architecture, naming, early-return control flow, strict typing, testing, Docker (`$VARIABLE` syntax and matching `$PORT:$PORT`), and `.env` hygiene.
- **`.agents/agents/`**:
  - `architect.md` — Validates feature-based modular architecture and layer separation.
  - `code-reviewer.md` — Audits code against naming, typing, control flow, and security rules.
  - `test-engineer.md` — Creates and maintains co-located frontend and backend tests.
  - `refactorer.md` — Refactors code to apply early returns, object mappers, and clean separation.
- **`.agents/skills/`**:
  - `project-setup` — Initializes base environment templates and `docker-compose.yml` (`$VAR` syntax).
  - `create-module` — Scaffolds feature modules and tests.
  - `pre-commit-check` — Runs linters, type checks, tests, and rule audits before commits.
  - `conventional-commit` — Formats commits using Conventional Commits (`feat:`, `fix:`, `chore:`, etc.).

## Getting Started

Run the full containerized stack with Docker Compose:

```bash
# 1. Configure environment variables (set HOST_CA_BUNDLE if behind a corporate SSL proxy)
cp .env.example .env

# 2. Build and start PostgreSQL, Redis, App (runs migrations automatically), and Queue Worker
docker compose up -d --build
```

Or run locally with Cargo / Laravel CLI:

```bash
cp .env.example .env
laravel migrate
npm run dev
```
