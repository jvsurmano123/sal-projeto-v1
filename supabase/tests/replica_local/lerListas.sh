#!/usr/bin/env bash
ler_lista() {
  local arquivo="$1"
  local linha
  while IFS= read -r linha; do
    [ -z "$linha" ] && continue
    printf '%s\n' "$linha"
  done < <(grep -v '^[[:space:]]*$' "$arquivo")
}
