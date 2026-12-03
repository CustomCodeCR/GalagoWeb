#!/usr/bin/env bash
set -euo pipefail
container="$1"
host="$2"
# Docker provider excludes starting/unhealthy containers from routing.
# Observe Docker readiness first, then allow provider event propagation.
for ((i=0; i<45; i++)); do
  state="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$container")"
  if [[ "$state" == healthy ]]; then break; fi
  if [[ "$state" == unhealthy || "$state" == exited || "$state" == dead ]]; then
    echo "Courier container is $state"; exit 1
  fi
  sleep 2
done
test "$state" = healthy || { echo 'Courier health readiness timed out'; exit 1; }
echo 'Courier container healthy; checking Traefik host route'
for ((i=0; i<45; i++)); do
  if body="$(curl -fsS --max-time 3 -H "Host: $host" http://127.0.0.1/health 2>/dev/null)" && [[ "$body" == ok ]]; then
    echo "Traefik route verified: $host"
    exit 0
  fi
  sleep 2
done
echo 'Traefik host route did not become ready'
docker inspect --format 'health={{.State.Health.Status}} networks={{range $k,$v := .NetworkSettings.Networks}}{{$k}} {{end}}' "$container"
docker inspect --format '{{json .Config.Labels}}' "$container" | python3 -c 'import sys,json; print(json.dumps({k:v for k,v in json.load(sys.stdin).items() if k.startswith("traefik.")},sort_keys=True))'
exit 1
