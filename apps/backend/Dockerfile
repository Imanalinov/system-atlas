# Собирает и запускает NestJS backend-приложение.
FROM node:22-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM deps AS build
WORKDIR /app
COPY nest-cli.json ./
COPY prisma.config.ts ./
COPY prisma ./prisma
COPY tsconfig*.json ./
COPY src ./src
RUN npm run build
RUN test -f dist/src/main.js

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8000
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY --from=build /app/generated ./generated
RUN test -f dist/src/main.js
EXPOSE ${PORT}
CMD ["node", "dist/src/main.js"]
