#!/bin/sh
set -eu
cd "$(dirname "$0")"

mkdir -p .local
pid_file=.local/server.pid
log_file=.local/servekccr.log
port=${PORT:-3000}

case "${1:-run}" in
  run|bg)
    if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
      echo "Port $port is already in use. Athens may already be running at http://localhost:$port"
      exit 1
    fi
    npm run build
    if [ "${1:-run}" = run ]; then
      exec node server.js
    fi
    nohup node server.js </dev/null >>"$log_file" 2>&1 &
    pid=$!
    echo "$pid" >"$pid_file"
    sleep 1
    if ! kill -0 "$pid" 2>/dev/null; then
      rm -f "$pid_file"
      echo "Athens failed to start. See $log_file"
      exit 1
    fi
    echo "Athens running at http://localhost:$port (PID $pid). Logs: $log_file"
    ;;
  stop)
    if [ ! -f "$pid_file" ]; then
      echo "No background process recorded by this script. For a foreground run, press Control+C."
      exit 0
    fi
    pid=$(cat "$pid_file")
    case "$pid" in
      ''|*[!0-9]*) echo "Invalid PID in $pid_file"; exit 1 ;;
    esac
    process=$(ps -p "$pid" -o comm= 2>/dev/null || true)
    if [ "${process##*/}" = node ] &&
       lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | grep -Fxq "n$(pwd -P)"; then
      kill "$pid"
      echo "Stopped Athens (PID $pid)."
    else
      echo "Recorded Athens process is no longer running."
    fi
    rm -f "$pid_file"
    ;;
  *)
    echo "Usage: $0 [run|bg|stop]"
    exit 1
    ;;
esac
