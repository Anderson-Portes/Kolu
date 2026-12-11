FROM node:24-alpine AS frontend

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY resources ./resources
COPY public ./public
COPY vite.config.ts tsconfig.json ./

RUN npm run build

FROM rust:bookworm AS builder

WORKDIR /app

COPY Cargo.toml Cargo.lock build.rs ./
COPY database ./database
COPY resources/views ./resources/views
COPY src ./src
COPY --from=frontend /app/public ./public

RUN cargo build --release --locked

FROM debian:bookworm-slim AS runtime

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=builder /app/target/release/kolu /usr/local/bin/kolu
COPY --from=frontend /app/public ./public
COPY --from=builder /app/resources/views ./resources/views

RUN mkdir -p storage/app storage/logs storage/framework/sessions

EXPOSE 8000

CMD ["kolu", "serve", "--host", "0.0.0.0", "--port", "8000"]

