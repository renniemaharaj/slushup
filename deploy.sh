#!/usr/bin/env bash
set -euo pipefail

echo "=== Checking Cloudflare authentication ==="
npx wrangler whoami

echo "=== Checking current intake status ==="
npx wrangler d1 execute APPLICATIONS --remote \
    --command "SELECT is_open FROM intake_settings WHERE id = 1"

echo "=== Installing dependencies ==="
npm ci --legacy-peer-deps

echo "=== Building website ==="
npm run build

echo "=== Pausing intake ==="
npx wrangler d1 execute APPLICATIONS --remote \
    --command "UPDATE intake_settings SET is_open = 0 WHERE id = 1"

echo "=== Applying database migrations ==="
npx wrangler d1 migrations apply APPLICATIONS --remote

echo "=== Deploying private rate limiter ==="
npx wrangler deploy --config deploy/wrangler.intake-rate.jsonc

echo "=== Deploying application mail worker ==="
npx wrangler deploy --config deploy/wrangler.application-mail.jsonc

echo "=== Deploying application API ==="
npx wrangler pages deploy \
    --project-name thewriterco \
    --branch light-up-trinidad-intake

echo "=== Deploying static website ==="
npx wrangler deploy --config deploy/wrangler.assets.jsonc

echo "=== Checking programme capacity ==="
npm run applications -- --production intake

echo "=== Checking referral sources ==="
npm run referrals -- --production list

echo "=== Deployment complete ==="
echo "Intake remains closed pending verification."
