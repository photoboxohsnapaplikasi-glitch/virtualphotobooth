#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
docker compose version >/dev/null
if [[ ! -e .env ]]; then
  umask 077
  read -rp 'Domain publik tanpa https:// (contoh booth.example.com) > ' domain
  read -rp 'Email admin > ' email
  read -rsp 'Kata sandi admin (10–128 karakter) > ' password
  echo
  read -rsp 'Ulangi kata sandi > ' repeat
  echo
  [[ "$domain" =~ ^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$ ]] || { echo 'Domain tidak valid.'; exit 1; }
  [[ "$email" =~ ^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$ ]] || { echo 'Email tidak valid.'; exit 1; }
  if [[ "$password" != "$repeat" || ${#password} -lt 10 || ${#password} -gt 128 || "$password" == *"'"* || "$password" == *'\'* ]]; then
    echo 'Periksa panjang dan kecocokan kata sandi. Untuk panduan ini hindari petik tunggal dan garis miring terbalik.'
    exit 1
  fi
  (set -C; printf "DOMAIN=%s\nADMIN_EMAIL=%s\nADMIN_PASSWORD='%s'\n" "$domain" "$email" "$password" > .env)
  unset password repeat
fi
docker compose config --quiet
docker compose build app
docker compose up -d --wait --pull missing
docker compose exec -T app node -e "fetch('http://127.0.0.1:3000/healthz').then(r => { if (!r.ok) process.exit(1); console.log('Server dan database siap.') })"
