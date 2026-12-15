# Guide: docs/self-hosting.md
# Debian slim, not Alpine: closest to the environment the app is developed in.
FROM node:24-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Full source + dev dependencies: migrations, create-admin, Excel import.
FROM deps AS tools
COPY . .
CMD ["npm", "run", "db:migrate"]

# No database is needed to build.
FROM tools AS build
ENV BUILD_STANDALONE=1 NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# The image that runs the app: only the traced files, as a non-root user.
FROM node:24-bookworm-slim AS app
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
