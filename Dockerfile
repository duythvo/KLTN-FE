# Frontend: React SPA served by nginx
# Single image for multiple environments. All config via env vars at runtime.

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# .env bị .dockerignore loại, nên tên app (tiêu đề tab) truyền vào lúc build
ARG VITE_APP_NAME="HỆ THỐNG QUẢN LÝ SÁNG KIẾN VÀ ĐÁNH GIÁ VIÊN CHỨC IUH"
ENV VITE_APP_NAME=$VITE_APP_NAME
# Build WITHOUT VITE_API_BASE_URL → dist uses /api (default fallback)
RUN npm run build

FROM nginx:1.27-alpine
# Template: nginx will substitute ${BACKEND_HOST} at startup
COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template
# Runtime config injection (API_BASE_URL for config.js, BACKEND_HOST resolution)
COPY docker/40-app-config.sh /docker-entrypoint.d/40-app-config.sh
RUN chmod +x /docker-entrypoint.d/40-app-config.sh
# React app
COPY --from=build /app/dist /usr/share/nginx/html

ENV BACKEND_HOST=backend
EXPOSE 80
