# Собирает и запускает NestJS backend-приложение из pnpm-монорепозитория.
FROM node:24-alpine AS base
WORKDIR /repo
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/backend/package.json apps/backend/package.json
RUN pnpm install --filter system-atlas-backend... --frozen-lockfile

FROM deps AS build
COPY apps/backend apps/backend
RUN pnpm --filter system-atlas-backend build
RUN test -f apps/backend/dist/src/main.js

# Dev-стейдж для локальной разработки с hot reload через nest --watch.
FROM deps AS dev
ENV NODE_ENV=development
ENV PORT=8000
COPY apps/backend apps/backend
WORKDIR /repo/apps/backend
# Prisma engine платформозависим, генерируем под образ (linux-musl).
RUN pnpm prisma:generate
EXPOSE ${PORT}
CMD ["pnpm", "start:dev"]

FROM base AS runtime
ENV NODE_ENV=production
ENV PORT=8000
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/backend/package.json apps/backend/package.json
RUN pnpm install --filter system-atlas-backend --prod --frozen-lockfile
COPY --from=build /repo/apps/backend/dist apps/backend/dist
COPY --from=build /repo/apps/backend/prisma apps/backend/prisma
COPY --from=build /repo/apps/backend/prisma.config.ts apps/backend/prisma.config.ts
WORKDIR /repo/apps/backend
RUN test -f dist/src/main.js
# Приложение работает без прав root; его файлы принадлежат root и доступны только на чтение.
USER node
EXPOSE ${PORT}
CMD ["node", "dist/src/main.js"]
