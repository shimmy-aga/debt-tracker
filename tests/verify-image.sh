#!/usr/bin/env bash
set -euo pipefail

image=${1:?Usage: bash tests/verify-image.sh IMAGE}
host_port=${IMAGE_TEST_PORT:-18080}
base_url="http://127.0.0.1:$host_port"
suffix=$(node -p 'require("node:crypto").randomUUID()')
container="debt-image-test-$suffix"
fresh="$container-fresh"
prior="$container-prior"
backup="$container-backup"
restored="$container-restored"
IMAGE_TEST_PASSWORD=$(node -p 'require("node:crypto").randomUUID()')
NEXTAUTH_SECRET=$(node -p 'require("node:crypto").randomUUID()')
export IMAGE_TEST_PASSWORD NEXTAUTH_SECRET

cleanup() {
  local status=$?
  if (( status != 0 )); then docker logs "$container" >&2 || true; fi
  docker rm -f "$container" >/dev/null 2>&1 || true
  docker volume rm "$fresh" "$prior" "$backup" "$restored" >/dev/null 2>&1 || true
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

start() {
  docker run --detach --pull=never --name "$container" --publish "127.0.0.1:$host_port:80" \
    --mount "type=volume,source=$1,target=/data" --env NEXTAUTH_SECRET \
    --env "NEXTAUTH_URL=$base_url" "$image"
  # Opening the protected API initializes the database and must return 401 before login.
  local status
  for (( attempt=0; attempt<30; attempt++ )); do
    status=$(curl --silent --max-time 2 --output /dev/null --write-out '%{http_code}' "$base_url/api/debt") || true
    if [[ $status == 401 ]]; then return; fi
    sleep 1
  done
  echo "Debt API did not become ready (last HTTP status $status)" >&2
  return 1
}

stop() {
  docker stop "$container" >/dev/null
  docker rm "$container" >/dev/null
}

fixture() {
  local phase=$1 storage=$2
  shift 2
  docker run --rm --interactive --pull=never --network none \
    --mount "type=volume,source=$storage,target=/data" --env IMAGE_TEST_PASSWORD \
    "$@" "$image" node --input-type=module - "$phase" < tests/database-fixture.mjs
}

journey() {
  node tests/image-journey.mjs "$base_url" "$1"
}

for volume in "$fresh" "$prior" "$backup" "$restored"; do
  docker volume create "$volume" >/dev/null
done

start "$fresh"
fixture fresh "$fresh"
journey fresh
stop

fixture prior "$prior"
start "$prior"
journey upgrade
fixture backup "$prior" --mount "type=volume,source=$backup,target=/backup" --env BACKUP_PATH=/backup/debt.db
journey after-backup
stop

start "$prior"
journey restart
stop

docker run --rm --pull=never --network none \
  --mount "type=volume,source=$backup,target=/backup,readonly" \
  --mount "type=volume,source=$restored,target=/data" "$image" cp /backup/debt.db /data/debt.db
start "$restored"
journey restore
stop

start "$prior"
journey check-source
