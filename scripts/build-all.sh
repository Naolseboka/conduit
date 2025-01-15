#!/usr/bin/env sh
set -e

PACKAGES="
  @conduit/shared
  @conduit/domain
  @conduit/queue
  @conduit/repositories
  @conduit/scheduler
  @conduit/workers
  @conduit/analytics
  @conduit/notifications
  @conduit/search
  @conduit/audit
  @conduit/permissions
  @conduit/reporting
"

for pkg in $PACKAGES; do
  npm run build -w "$pkg"
done

npm run build -w @conduit/api
npm run build -w @conduit/worker
npm run build -w @conduit/web
