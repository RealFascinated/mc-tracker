# syntax=docker/dockerfile:1

# Frontend: built in its own stage so it runs in parallel with the Rust build
# and a UI-only change never invalidates the cached Rust dependency layer.
FROM oven/bun:1 AS web
WORKDIR /app/www
COPY www/package.json www/bun.lock ./
RUN bun install --frozen-lockfile
COPY www ./
ENV MC_TRACKER_EMBED_BUILD=1 \
  VITE_MC_TRACKER_API_URL= \
  VITE_MC_TRACKER_UI_BASEPATH=/ui
RUN bun run build

FROM rust:1-bookworm AS builder
RUN apt-get update \
  && apt-get install -y --no-install-recommends libpq-dev pkg-config \
  && rm -rf /var/lib/apt/lists/*
# Avoid intermittent crates.io HTTP/2 framing errors in CI/Docker builders.
ENV CARGO_HTTP_MULTIPLEXING=false \
  CARGO_NET_RETRY=10 \
  SKIP_FRONTEND=1
WORKDIR /app
COPY Cargo.toml Cargo.lock ./
COPY crates ./crates
COPY tests/integration ./tests/integration
COPY --from=web /app/www/dist ./www/dist
# Persistent target/registry caches keep rebuilds incremental: only crates
# whose sources (or the embedded UI) changed are recompiled.
RUN --mount=type=cache,target=/usr/local/cargo/registry \
  --mount=type=cache,target=/usr/local/cargo/git \
  --mount=type=cache,target=/app/target \
  cargo build --release --locked -p mc-tracker \
  && cp target/release/mc-tracker /mc-tracker

FROM debian:bookworm-slim AS runtime
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates libpq5 wget \
  && rm -rf /var/lib/apt/lists/* \
  && useradd --system --create-home --home-dir /nonexistent --shell /usr/sbin/nologin mctracker \
  && mkdir -p /data/databases \
  && chown -R mctracker:mctracker /data

COPY --from=builder /mc-tracker /usr/local/bin/mc-tracker

ENV MAXMIND_DATABASE_DIR="/data/databases"
EXPOSE 3000
VOLUME ["/data"]
USER mctracker:mctracker
HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \
  CMD ["wget", "-q", "--spider", "http://127.0.0.1:3000/health"]

ENTRYPOINT ["mc-tracker"]
