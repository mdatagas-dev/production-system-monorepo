#!/usr/bin/env bash
cd "$(dirname "$0")"

trap 'kill 0' EXIT INT TERM

echo "frontend  -> http://localhost:3000"
echo "backend   -> http://localhost:3001"
echo

(cd frontend && npm run dev) &
(cd backend && node --watch src/index.js) &

wait
