#!/bin/sh
# Runtime configuration injection for nginx + FE
# Sets API base URL in public/config.js (read by axios at startup)
set -e

# API_BASE_URL: for edge cases where you need to override the default /api proxy
# Usually empty → FE uses /api (nginx proxy)
# Or set to full URL: https://api.example.com (Cloudflare-like scenarios)
if [ -n "$API_BASE_URL" ]; then
  printf 'window.__APP_CONFIG__ = { apiBaseUrl: "%s" };\n' "$API_BASE_URL" > /usr/share/nginx/html/config.js
fi

# Envsubst: replace ${BACKEND_HOST} in nginx template
# nginx entrypoint already runs envsubst, so this is automatic when using /etc/nginx/templates/
export BACKEND_HOST="${BACKEND_HOST:-backend}"
