#!/usr/bin/env bash
# Manual production deploy for the wpseemol ecosystem.
# Opening or editing this file does not deploy anything.
# `bash deploy.sh` shows a picker, then asks you to confirm before Vercel runs.
#
# social is still under development and is skipped on purpose.
#
# Order: backend-api first (its Vercel build migrates and seeds the database),
# then the frontends. Run these from the repo root after `vercel login`.
# Each folder already has its own Vercel project. First-time folders ask to link.
#
# Skip a project by not running its block.

set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"

# Push one project's local .env.pro values to Vercel Production.
# Values are read from the file and are never printed.
# Empty values and comment lines are skipped.
# backend-api keeps the Prisma database URLs that Vercel already owns.
push_env() {
  local app="$1"
  local env_file="$ROOT/$app/.env.pro"
  if [[ ! -f "$env_file" ]]; then
    echo "skip env: $app/.env.pro is missing"
    return 0
  fi
  echo "push env: $app"
  (
    cd "$ROOT/$app"
    while IFS= read -r line || [[ -n "$line" ]]; do
      line="${line%$'\r'}"
      [[ -z "${line//[[:space:]]/}" || "$line" =~ ^[[:space:]]*# ]] && continue
      [[ "$line" != *=* ]] && continue
      key="${line%%=*}"
      val="${line#*=}"
      key="${key#"${key%%[![:space:]]*}"}"
      key="${key%"${key##*[![:space:]]}"}"
      if [[ "$val" == \"*\" ]]; then val="${val:1:-1}"; fi
      if [[ "$val" == \'*\' ]]; then val="${val:1:-1}"; fi
      [[ -z "$key" || -z "$val" ]] && continue
      if [[ "$app" == "backend-api" && ( "$key" == "API_DATABASE_URL" || "$key" == "API_DATABASE_URL_POOLED" ) ]]; then
        continue
      fi
      printf '%s' "$val" | vercel env add "$key" --environment production --force --yes >/dev/null
      echo "set $key"
    done < .env.pro
  )
}

deploy_app() {
  local app="$1"
  # Production deploys always refresh Vercel env from that project's .env.pro first.
  push_env "$app"
  echo "deploy: $app"
  (cd "$ROOT/$app" && vercel --prod)
}

usage() {
  cat <<'EOF'
Nothing was deployed.

From the repo root:

  bash deploy.sh              # pick projects, upload each .env.pro, then deploy
  bash deploy.sh env          # pick projects and upload .env.pro only

Or name the projects yourself:

  bash deploy.sh env backend-api
  bash deploy.sh api
  bash deploy.sh wpseemol
  bash deploy.sh all
EOF
}

SHIPPING=(backend-api wpseemol locate tic-tac-toe wpsketch sudoku admin-dashboard)

confirm_tty() {
  local prompt="$1"
  if [[ ! -t 0 ]]; then
    return 0
  fi
  # Drop a leftover Enter from the project picker so it cannot auto-answer N.
  local leftover=""
  while IFS= read -r -t 0.05 leftover; do
    leftover=""
  done
  local answer=""
  echo
  read -r -p "$prompt [y/N] " answer
  if [[ ! "$answer" =~ ^[Yy]([Ee][Ss])?$ ]]; then
    echo "Cancelled. Nothing was deployed."
    exit 0
  fi
}

pick_projects() {
  local mode="$1"
  local outfile="$2"
  if ! node "$ROOT/scripts/deploy-select.mjs" "$mode" >"$outfile"; then
    exit 0
  fi
}

run_selected() {
  local mode="$1"
  shift
  local apps=("$@")
  if [[ ${#apps[@]} -eq 0 ]]; then
    echo "Cancelled. Nothing was deployed."
    exit 0
  fi

  if [[ "$mode" == "env" ]]; then
    local app
    for app in "${apps[@]}"; do
      push_env "$app"
    done
    return 0
  fi

  # API first when it is in the selection, then the rest in shipping order.
  local app
  for app in "${SHIPPING[@]}"; do
    local selected
    for selected in "${apps[@]}"; do
      if [[ "$selected" == "$app" ]]; then
        deploy_app "$app"
        break
      fi
    done
  done
}

cmd="${1:-}"
target="${2:-}"

case "$cmd" in
  "")
    if [[ ! -t 0 ]]; then
      usage
      exit 1
    fi
    picked_file="$(mktemp)"
    trap 'rm -f "$picked_file"' EXIT
    pick_projects deploy "$picked_file"
    mapfile -t picked < "$picked_file"
    confirm_tty "Upload each .env.pro to Vercel Production and deploy?"
    run_selected deploy "${picked[@]}"
    ;;
  env)
    case "$target" in
      "")
        if [[ ! -t 0 ]]; then
          usage
          exit 1
        fi
        picked_file="$(mktemp)"
        trap 'rm -f "$picked_file"' EXIT
        pick_projects env "$picked_file"
        mapfile -t picked < "$picked_file"
        confirm_tty "Upload Production env now?"
        run_selected env "${picked[@]}"
        ;;
      backend-api|wpseemol|locate|tic-tac-toe|wpsketch|sudoku|admin-dashboard)
        confirm_tty "Upload Production env for $target?"
        push_env "$target"
        ;;
      all)
        confirm_tty "Upload Production env for every shipping project?"
        run_selected env "${SHIPPING[@]}"
        ;;
      social)
        echo "social is still under development. Skipped."
        exit 1
        ;;
      *)
        usage
        exit 1
        ;;
    esac
    ;;
  api)
    confirm_tty "Upload backend-api/.env.pro and deploy backend-api?"
    deploy_app backend-api
    ;;
  wpseemol|locate|tic-tac-toe|wpsketch|sudoku|admin-dashboard)
    confirm_tty "Upload $cmd/.env.pro and deploy $cmd?"
    deploy_app "$cmd"
    ;;
  social)
    echo "social is still under development. Skipped."
    exit 1
    ;;
  all)
    confirm_tty "Upload every .env.pro and deploy every shipping project? API first."
    run_selected deploy "${SHIPPING[@]}"
    ;;
  *)
    usage
    exit 1
    ;;
esac
