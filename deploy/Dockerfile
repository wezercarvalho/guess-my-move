FROM node:26.15.1-bookworm-slim@sha256:91800df00693b328158b9ed5ed77eb28d63afdba500fed37789eed57dc17e214 AS build
WORKDIR /workspace
COPY . .
RUN npm install --global corepack@0.36.0 \
    && corepack enable \
    && yarn install --immutable
ARG REVISION
RUN printf '%s' "$REVISION" | grep -Eq '^[0-9a-f]{40}$' \
    && VITE_RELEASE_SHA="$REVISION" yarn build \
    && node deploy/release-artifacts.mjs apps/web/dist "$REVISION" \
    && yarn workspace @guess-my-move/server test:compiled

FROM build AS server-dependencies
RUN YARN_ENABLE_IMMUTABLE_INSTALLS=true yarn workspaces focus @guess-my-move/server --production

FROM node:26.15.1-bookworm-slim@sha256:91800df00693b328158b9ed5ed77eb28d63afdba500fed37789eed57dc17e214 AS server
ARG REVISION
LABEL org.opencontainers.image.source="https://github.com/wezercarvalho/guess-my-move" \
      org.opencontainers.image.revision="${REVISION}"
WORKDIR /workspace
ENV NODE_ENV=production
COPY --chown=node:node --from=server-dependencies /workspace/node_modules ./node_modules
COPY --chown=node:node --from=server-dependencies /workspace/package.json ./
COPY --chown=node:node --from=server-dependencies /workspace/apps/server/package.json ./apps/server/
COPY --chown=node:node --from=server-dependencies /workspace/apps/server/dist ./apps/server/dist
COPY --chown=node:node --from=server-dependencies /workspace/packages/core/package.json ./packages/core/
COPY --chown=node:node --from=server-dependencies /workspace/packages/core/dist ./packages/core/dist
COPY --chown=node:node --from=server-dependencies /workspace/packages/marbles/package.json ./packages/marbles/
COPY --chown=node:node --from=server-dependencies /workspace/packages/marbles/dist ./packages/marbles/dist
COPY --chown=node:node --from=server-dependencies /workspace/packages/swing/package.json ./packages/swing/
COPY --chown=node:node --from=server-dependencies /workspace/packages/swing/dist ./packages/swing/dist
COPY --chown=node:node --from=server-dependencies /workspace/apps/web/public/swing/*.json ./apps/web/public/swing/
USER node
CMD ["node", "apps/server/dist/main.js"]

FROM nginx:1.30.8-alpine@sha256:0616b208d25086f7a903e993626c56193787307fec4423bf7d3ce77194d2b1c5 AS frontend
ARG REVISION
LABEL org.opencontainers.image.source="https://github.com/wezercarvalho/guess-my-move" \
      org.opencontainers.image.revision="${REVISION}"
COPY --chmod=644 deploy/nginx.conf /etc/nginx/nginx.conf
COPY --from=build /workspace/apps/web/dist /usr/share/nginx/html
RUN sed -i "s/@REVISION@/${REVISION}/g" /etc/nginx/nginx.conf
USER nginx
ENTRYPOINT []
CMD ["nginx", "-g", "daemon off;"]
