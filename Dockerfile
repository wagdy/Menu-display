# syntax=docker/dockerfile:1

# ---- Build ----
FROM node:22-alpine AS build
WORKDIR /app/frontend

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build -- --configuration production

# ---- Serve ----
FROM nginx:1.27-alpine AS runtime

# Default to port 80 locally; Railway overrides PORT dynamically at runtime.
# Restricting envsubst to ^PORT$ guarantees Nginx variables like $uri are untouched.
ENV PORT=80
ENV NGINX_ENVSUBST_FILTER="^PORT$"

COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/frontend/dist/frontend/browser /usr/share/nginx/html

EXPOSE 80
