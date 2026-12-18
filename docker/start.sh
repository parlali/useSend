#!/bin/sh
set -e

echo "Deploying prisma migrations"
node /migration/node_modules/prisma/build/index.js migrate deploy --schema ./apps/web/prisma/schema.prisma

echo "Starting web server"
exec node apps/web/server.js
