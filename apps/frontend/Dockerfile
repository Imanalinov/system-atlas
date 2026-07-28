# Собирает и запускает frontend (Vite/React) из pnpm-монорепозитория.
FROM node:24-alpine AS base
WORKDIR /repo
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/frontend/package.json apps/frontend/package.json
RUN pnpm install --filter system-atlas-frontend... --frozen-lockfile

# Dev-стейдж для локальной разработки с hot reload через Vite dev server.
FROM deps AS dev
ENV NODE_ENV=development
COPY apps/frontend apps/frontend
WORKDIR /repo/apps/frontend
EXPOSE 5173
CMD ["pnpm", "dev"]

# Build-стейдж: собирает статику (VITE_* переменные переопределяют env-файлы).
FROM deps AS build
ARG VITE_API_BASE_URL
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
COPY apps/frontend apps/frontend
RUN pnpm --filter system-atlas-frontend build
RUN test -f apps/frontend/dist/index.html

# Runtime-стейдж: nginx раздаёт собранную статику.
FROM nginx:1.27-alpine AS runtime
COPY apps/frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/frontend/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
