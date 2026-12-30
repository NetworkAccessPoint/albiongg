#!/bin/sh
set -eu
cd "$(dirname "$0")"
case "${1:-}" in
  https|local) ;;
  *) echo 'Use ./deploy.sh https (dedicated domain) or ./deploy.sh local (existing proxy)' >&2; exit 2 ;;
esac
docker compose version
docker info >/dev/null
if [ ! -f .env.production.local ]; then
  password=$(openssl rand -hex 32)
  (umask 077; set -C; printf 'DB_PASSWORD=%s\n' "$password" > .env.production.local)
fi
compose() {
  docker compose --env-file .env.production.local -f compose.prod.yml "$@"
}
compose config -q
compose build app
compose up -d --wait db
compose run --rm --no-deps app npm run db:migrate:deploy
compose run --rm --no-deps app npm run db:seed
. ./ops/activate-app.sh
activate_app
if [ "$1" = https ]; then
  compose --profile https up -d --wait caddy
fi
compose --profile https ps
