#!/usr/bin/env bash
set -euo pipefail
SUITES='banco integracao acesso nucleo passeio campo push'
SUITES_COM_ARQUIVO='acesso nucleo passeio campo push'
RECEITA='.github/workflows/testes-sob-demanda.yml .github/scripts/alvo-da-prova-pesada.sh'

recusar() { echo "ERRO: $1" >&2; exit 2; }
blob() { git rev-parse --verify --quiet "$1:$2" || echo ausente; }
if [[ "$EVENTO" == push ]]; then
  [[ "$BRANCH" =~ ^teste-remoto/([a-z]+)(/([A-Za-z0-9_-]+))?/[A-Za-z0-9._-]+$ ]] ||
    recusar 'use teste-remoto/<suite>/<nome> ou teste-remoto/<suite>/<arquivo>/<nome>'
  suite="${BASH_REMATCH[1]}" arquivo="${BASH_REMATCH[3]:-}" alvo="$SHA_DO_EVENTO"
else
  suite="$SUITE_PEDIDA" arquivo="$ARQUIVO_PEDIDO" alvo="${ALVO_PEDIDO:-$SHA_DO_EVENTO}"
fi
[[ "$suite" =~ ^[a-z]+$ && " $SUITES tudo " == *" $suite "* ]] || recusar "suíte fora da lista: $SUITES tudo"
if [[ ! "$alvo" =~ ^[0-9a-f]{40}$ ]]; then
  [[ "$alvo" =~ ^[A-Za-z0-9][A-Za-z0-9._/-]*$ ]] || recusar 'o alvo precisa ser um SHA de 40 caracteres ou uma branch'
  alvo="$(git rev-parse --verify --quiet "refs/remotes/origin/$alvo^{commit}")" || recusar 'a branch pedida não existe'
fi
[[ -n "$(git branch -r --contains "$alvo" 2>/dev/null)" ]] || recusar 'o SHA não está em nenhuma branch deste repositório'
caminho='' partes=''
if [[ -n "$arquivo" ]]; then
  [[ " $SUITES_COM_ARQUIVO " == *" $suite "* ]] || recusar "só aceitam arquivo: $SUITES_COM_ARQUIVO"
  [[ "$arquivo" =~ ^[A-Za-z0-9_-]+$ ]] || recusar 'o arquivo vai sem pasta e sem extensão'
  caminho="$(git ls-tree --name-only "$alvo" "apps/central/tests/$suite/" |
    grep -E "/$arquivo\.(spec|test)\.ts$" | sed 's|^apps/central/||')" || recusar 'o arquivo não existe nessa suíte, nesse SHA'
fi
[[ "$suite" == tudo ]] && pedidas="$SUITES" || pedidas="$suite"
for item in $pedidas; do
  divisao='1/1'
  [[ "$item" == campo && -z "$caminho" ]] && divisao='1/2 2/2'
  for parte in $divisao; do partes+=",{\"suite\":\"$item\",\"parte\":\"$parte\"}"; done
done
printf 'sha=%s\ncaminho=%s\npartes=[%s]\n' "$alvo" "$caminho" "${partes#,}" >>"$GITHUB_OUTPUT"
{
  printf '## Prova pesada\n\n- SHA testado: `%s`\n- Suíte: `%s` %s\n' "$alvo" "$suite" "$caminho"
  veredito='a receita é a mesma da `main`'
  for item in $RECEITA; do
    usada="$(blob "$SHA_DO_EVENTO" "$item")" da_main="$(blob refs/remotes/origin/main "$item")"
    printf -- '- `%s`: usado `%s`, na main `%s`\n' "$item" "$usada" "$da_main"
    [[ "$usada" == "$da_main" && "$usada" != ausente ]] || veredito='**não vale como prova**: a receita difere da `main`'
  done
  printf -- '- Validade: %s\n' "$veredito"
} >>"$GITHUB_STEP_SUMMARY"
