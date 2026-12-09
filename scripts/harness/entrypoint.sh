#!/bin/sh
# Make the port in config.php (DB_PORT) inside the container reach the database container, so the same config.php works here.
set -e
socat TCP-LISTEN:${DB_PORT:-3307},bind=127.0.0.1,fork,reuseaddr,nodelay "TCP:${DB_HOST:-irarm-db}:3306,nodelay" &
exec "$@"
