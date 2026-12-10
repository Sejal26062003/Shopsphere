# ---------- 1. Build the React app ----------
FROM node:22-alpine AS build
WORKDIR /app

# Install exactly the locked versions (cached unless dependencies change)
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

# The API is reached through nginx on the same origin
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# ---------- 2. Serve it with nginx (runs as a non-root user) ----------
FROM nginxinc/nginx-unprivileged:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1
