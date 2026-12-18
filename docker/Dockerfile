FROM node:22.23.5-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV SKIP_ENV_VALIDATION="true"
ENV DOCKER_OUTPUT=1
ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_PUBLIC_IS_CLOUD="false"

RUN corepack enable
RUN corepack prepare pnpm@9.12.0 --activate

FROM base AS builder
RUN apk add --no-cache libc6-compat
RUN apk update
# Set working directory
WORKDIR /app
# Replace <your-major-version> with the major version installed in your repository. For example:
# RUN yarn global add turbo@^2
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY ./apps/web ./apps/web
COPY ./packages ./packages
RUN pnpm add turbo@^2.5.2 -g

# Generate a partial monorepo with a pruned lockfile for a target workspace.
# Assuming "web" is the name entered in the project's package.json: { name: "web" }
RUN pnpm turbo prune web --docker

# Add lockfile and package.json's of isolated subworkspace
FROM base AS installer
RUN apk add --no-cache libc6-compat
RUN apk update
WORKDIR /app


# First install the dependencies (as they change less often)
COPY .gitignore .gitignore
COPY --from=builder /app/out/json/ .
COPY --from=builder /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile


# Build the project
COPY --from=builder /app/out/full/ .

RUN pnpm turbo run build --filter=web...

# Preserve pnpm's dependency links for the locked Prisma CLI and its native engines.
RUN mkdir -p /migration/node_modules/.pnpm && \
    cd /app/node_modules/.pnpm && \
    cp -a prisma@* @prisma+* esbuild@* @esbuild+* esbuild-register@* debug@* ms@* /migration/node_modules/.pnpm/ && \
    ln -s "$(readlink -f /app/apps/web/node_modules/prisma | sed 's|^/app/|/migration/|')" /migration/node_modules/prisma && \
    node /migration/node_modules/prisma/build/index.js --version

FROM base AS runner
WORKDIR /app



COPY --from=installer /app/apps/web/next.config.js .
COPY --from=installer /app/apps/web/package.json .
COPY --from=installer /app/pnpm-lock.yaml .


# Automatically leverage output traces to reduce image size
# https://nextjs.org/docs/advanced-features/output-file-tracing
COPY --from=installer  /app/apps/web/.next/standalone ./
COPY --from=installer  /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=installer  /app/apps/web/public ./apps/web/public

# Copy prisma files
COPY --from=installer  /app/apps/web/prisma/schema.prisma ./apps/web/prisma/schema.prisma
COPY --from=installer  /app/apps/web/prisma/migrations ./apps/web/prisma/migrations
COPY --from=installer /migration /migration

# set this so it throws error where starting server
ENV SKIP_ENV_VALIDATION="false"

COPY  ./docker/start.sh ./start.sh

HEALTHCHECK --interval=10s --timeout=5s --start-period=60s --retries=3 \
    CMD ["node", "-e", "fetch('http://' + process.env.HOSTNAME + ':' + (process.env.PORT || 3000) + '/api/health', { redirect: 'manual' }).then(async r => process.exit(r.ok && (await r.json()).data === 'Healthy' ? 0 : 1)).catch(() => process.exit(1))"]

CMD ["sh", "start.sh"]