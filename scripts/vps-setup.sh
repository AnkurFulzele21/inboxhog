#!/usr/bin/env bash
set -euo pipefail

# InboxHog Production VPS Bootstrap (Ubuntu 22.04 / 24.04)
# Runs Docker Compose + Cloudflare Tunnel with zero publicly exposed app ports.
# Usage: sudo bash scripts/vps-setup.sh [/opt/inboxhog]

APP_DIR="${1:-/opt/inboxhog}"
HEALTH_URL="http://127.0.0.1:3005/api/health"

echo "==> [1/6] Checking system packages and firewall (UFW)..."
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y ca-certificates curl ufw

ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw --force enable
ufw status verbose

echo "==> [2/6] Ensuring Docker Engine and Compose plugin are installed..."
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
fi
if ! docker compose version >/dev/null 2>&1; then
  apt-get install -y docker-compose-plugin
fi
systemctl enable --now docker

if [ -n "${SUDO_USER:-}" ] && [ "${SUDO_USER}" != "root" ]; then
  usermod -aG docker "${SUDO_USER}" || true
fi

echo "==> [3/6] Verifying app directory and .env..."
mkdir -p "${APP_DIR}"
if [ ! -f "${APP_DIR}/docker-compose.yml" ]; then
  echo "ERROR: ${APP_DIR}/docker-compose.yml not found. Clone the repo into ${APP_DIR} first." >&2
  exit 1
fi
if [ ! -f "${APP_DIR}/.env" ]; then
  echo "ERROR: ${APP_DIR}/.env not found. Upload your production .env file to ${APP_DIR}/.env first." >&2
  exit 1
fi
chmod 600 "${APP_DIR}/.env"

TURNSTILE_VAL="$(grep -E '^TURNSTILE_HOSTNAMES=' "${APP_DIR}/.env" | tail -n 1 | cut -d= -f2- || true)"
if echo "${TURNSTILE_VAL}" | grep -qiE '(^|[[:space:],])(localhost|127\.0\.0\.1)([[:space:],]|$)'; then
  echo "ERROR: TURNSTILE_HOSTNAMES in ${APP_DIR}/.env must not include localhost or 127.0.0.1 in production." >&2
  exit 1
fi

echo "==> [4/6] Building and starting InboxHog + Cloudflare Tunnel..."
cd "${APP_DIR}"
docker compose --profile tunnel up -d --build

echo "==> [5/6] Waiting for container healthcheck..."
HEALTHY=0
for i in $(seq 1 30); do
  if curl -fsS "${HEALTH_URL}" >/dev/null 2>&1; then
    HEALTHY=1
    break
  fi
  sleep 2
done

if [ "${HEALTHY}" -ne 1 ]; then
  echo "ERROR: ${HEALTH_URL} did not become healthy in 60s. Check: docker compose logs --tail 80" >&2
  docker compose ps
  exit 1
fi

echo "==> [6/6] Verified!"
docker compose ps
echo "Local health check OK: ${HEALTH_URL}"
echo "Next: confirm Cloudflare Tunnel shows the new VPS connector active, then stop your MacBook container for zero-downtime cutover."
