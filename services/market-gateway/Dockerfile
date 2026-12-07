# Multi-stage Dockerfile for VeloChart Market Gateway (build from monorepo root)
FROM rust:1.86-slim-bookworm AS builder
WORKDIR /app

COPY Cargo.toml Cargo.lock ./
COPY packages/indicators-wasm packages/indicators-wasm
COPY services/market-gateway services/market-gateway
COPY services/alert-worker services/alert-worker

RUN cargo build --release -p velochart-market-gateway

FROM debian:bookworm-slim AS runner
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
RUN useradd -r -s /bin/false velochart

COPY --from=builder /app/target/release/velochart-market-gateway /usr/local/bin/velochart-market-gateway

USER velochart
ENV PORT=4100
ENV RUST_LOG=info
EXPOSE 4100
CMD ["/usr/local/bin/velochart-market-gateway"]
