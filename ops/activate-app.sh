# The caller provides compose() and has already built/tagged the candidate.
activate_app() {
  current=$(compose ps -q app) || return 1
  previous=""
  if [ -n "$current" ]; then
    previous=$(docker inspect -f '{{.Image}}' "$current") || return 1
  fi
  if compose up -d --no-deps --no-build --wait --wait-timeout 150 app </dev/null; then
    return 0
  fi
  if [ -n "$previous" ]; then
    echo "Candidate unhealthy. Restoring previous application image." >&2
    docker tag "$previous" albiongg-uk-app:latest || return 1
    compose up -d --no-deps --no-build --wait --wait-timeout 150 app </dev/null || return 1
  fi
  return 1
}
