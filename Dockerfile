# The Kaashi app: the API server, which also serves the built web app.
# Used by compose.yaml for a one-command local run, and deployable as is.

# Official Node 22 image, pinned by digest. Update the tag and digest together.
ARG NODE_IMAGE=node:22-alpine@sha256:2dcba0c1231f6aeb65339ab6c76a46f4c1e5f697de5a48243abdcbf50edbc498

# --- Build: install every dependency and build all workspaces ----------------
FROM ${NODE_IMAGE} AS build
WORKDIR /app

# Package files first, so the install layer is reused until dependencies change.
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN npm ci

COPY . .
RUN npm run build

# --- Runtime: production dependencies and build output only ------------------
FROM ${NODE_IMAGE}
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
# Only the server's dependencies: the web app's libraries are bundled into
# apps/web/dist by the build.
RUN npm ci --omit=dev --workspace @kaashi/server && npm cache clean --force

# The server finds the web app relative to the repo root (/app).
COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/server/dist apps/server/dist
COPY --from=build /app/apps/web/dist apps/web/dist

# The build being run, reported by /api/health. Deployments pass the commit
# hash; set last, so a new value doesn't invalidate the layers above.
ARG KAASHI_VERSION=dev
ENV KAASHI_VERSION=${KAASHI_VERSION}

USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "apps/server/dist/index.js"]
