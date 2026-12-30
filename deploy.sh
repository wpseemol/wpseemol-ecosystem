#!/usr/bin/env bash
# Manual production deploy for the wpseemol ecosystem.
# This file only lists the commands. Nothing here runs on its own, and writing
# or opening this file does not deploy anything.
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
      while vercel env remove "$key" --environment production --confirm-name "$key" >/dev/null 2>&1; do
        :
      done
      printf '%s' "$val" | vercel env add "$key" --environment production --yes >/dev/null
      echo "set $key"
    done < .env.pro
  )
}

deploy_app() {
  local app="$1"
  echo "deploy: $app"
  (cd "$ROOT/$app" && vercel --prod)
}

usage() {
  cat <<'EOF'
Nothing was deployed.

Copy a command, or run one of these yourself when you want to deploy:

  # Upload Production env from each local .env.pro (optional, once or when env changes)
  bash deploy.sh env backend-api
  bash deploy.sh env wpseemol
  bash deploy.sh env locate
  bash deploy.sh env tic-tac-toe
  bash deploy.sh env wpsketch
  bash deploy.sh env sudoku
  bash deploy.sh env admin-dashboard

  # Deploy. API first, then the sites. social is not included.
  bash deploy.sh api
  bash deploy.sh wpseemol
  bash deploy.sh locate
  bash deploy.sh tic-tac-toe
  bash deploy.sh wpsketch
  bash deploy.sh sudoku
  bash deploy.sh admin-dashboard

  # Same shipping set, in order. Still only runs when you type this.
  bash deploy.sh all
EOF
}

cmd="${1:-}"
target="${2:-}"

case "$cmd" in
  env)
    case "$target" in
      backend-api|wpseemol|locate|tic-tac-toe|wpsketch|sudoku|admin-dashboard)
        push_env "$target"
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
    deploy_app backend-api
    ;;
  wpseemol|locate|tic-tac-toe|wpsketch|sudoku|admin-dashboard)
    deploy_app "$cmd"
    ;;
  social)
    echo "social is still under development. Skipped."
    exit 1
    ;;
  all)
    # API first, then every shipping frontend. social stays out.
    deploy_app backend-api
    deploy_app wpseemol
    deploy_app locate
    deploy_app tic-tac-toe
    deploy_app wpsketch
    deploy_app sudoku
    deploy_app admin-dashboard
    ;;
  *)
    usage
    ;;
esac
