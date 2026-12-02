## Merge pelo próprio agente (decisão do dono, 02/12) — substitui "não faça merge"
Você faz o merge do seu PR assim que ele estiver pronto, sem esperar ninguém:
```
flock /var/lock/central-merge.lock bash -c '
  git fetch origin && git merge --no-edit origin/main || exit 1
  # se tiver migration 99999999999999_*.sql: git mv para uma versão maior que a última de origin/main (formato AAAAMMDDHHMMSS) e ajuste referências
  # rode a bateria da SUA área + tsc -b + temaCentral + versaoDasMigrations; com migration, também o banco (dentro do cadeado do banco)
  git push && gh pr merge <N> --merge
'
```
- Se a bateria falhar por causa do merge com a main, conserte e tente de novo. Não force nada.
- Depois do merge: `bash /tmp/claude-0/-root-orca-workspaces-sal-projeto-v1-transformar-central-maxima/cae3e6a1-70b8-4317-81c3-a0c614c67171/scratchpad/quadro-sync.sh` e siga para a próxima etapa. Sem limite de PRs abertos.
- Se você quebrar a main, consertar é a sua prioridade número 1.
- Seu PR depende de outro que ainda não entrou? Faça merge depois dele (pergunte ao coordenador só se travar).
