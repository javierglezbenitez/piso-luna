# Multi-stage build: compile TypeScript in `build`, ship a small runtime image.
#
# better-sqlite3 publishes prebuilt binaries for linux/amd64 and linux/arm64.
# If a prebuild is missing for the target platform, add `python3 make g++` to
# the build stage so the native addon can compile from source:
#   RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++

FROM node:24-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY tsconfig.json ./
COPY src ./src
COPY public ./public
COPY scripts ./scripts
RUN npm run build

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_PATH=/data/app.db
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

RUN mkdir -p /data && chown node:node /data

COPY --from=build /app/dist ./dist
COPY --from=build /app/public ./public

USER node
EXPOSE 3000
CMD ["node", "dist/api/server.js"]
