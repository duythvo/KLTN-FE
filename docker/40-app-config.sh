#!/bin/sh
# Ghi địa chỉ API vào config.js khi container khởi động: một image dùng được cho mọi môi trường.
set -e
if [ -n "$API_BASE_URL" ]; then
  printf 'window.__APP_CONFIG__ = { apiBaseUrl: "%s" };\n' "$API_BASE_URL" > /usr/share/nginx/html/config.js
fi
