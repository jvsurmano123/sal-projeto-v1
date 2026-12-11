#!/usr/bin/env bash
ler_lista() {
  local arquivo="$1"
  local linha
  while IFS= read -r linha; do
    [ -z "$linha" ] && continue
    printf '%s\n' "$linha"
  done < <(grep -v '^[[:space:]]*$' "$arquivo")
}

testes_do_estado_final() {
  local pasta="$1"
  local lista_com_dados="$2"
  local com_dados=" "
  local linha
  local arquivo
  local nome
  while IFS= read -r linha; do
    com_dados+="$linha "
  done < <(ler_lista "$lista_com_dados")
  for arquivo in "$pasta"/*.sql; do
    [ -e "$arquivo" ] || continue
    nome="$(basename "$arquivo" .sql)"
    case "$com_dados" in
      *" $nome "*) ;;
      *) printf '%s\n' "$nome" ;;
    esac
  done | LC_ALL=C sort
}
