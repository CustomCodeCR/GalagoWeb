FROM node:24.16.0 AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ARG VITE_API_URL=https://api.logisticacastrofallas.com
ARG VITE_BUILD_SHA=local
ARG VITE_RELEASE_CHANNEL=production
ENV VITE_API_URL=${VITE_API_URL} VITE_BUILD_SHA=${VITE_BUILD_SHA} VITE_RELEASE_CHANNEL=${VITE_RELEASE_CHANNEL}
RUN DHOLE_DOCKER_BUILD=1 pnpm test && pnpm build
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=5s --timeout=3s --start-period=10s --start-interval=2s --retries=3 CMD wget -qO- http://127.0.0.1/health || exit 1
