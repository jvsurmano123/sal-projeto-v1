# Sessão local, prazo offline e revalidação (issue #20)

O app guarda no aparelho o "usuário local" (sessão + perfil com cargo e fazenda) para funcionar
dias sem sinal. Para um membro removido ou rebaixado não ficar com acesso indefinido, esse registro
tem prazo, contado desde a **última vez que o perfil foi confirmado pelo servidor** (`validadoEm`).

| Tempo sem validar online | O que acontece |
|---|---|
| até 7 dias | funciona normal |
| de 7 a 30 dias | tela "Sessão expirada": exige internet para continuar; dá para **exportar as pendências** antes. Nada é apagado |
| mais de 30 dias | os dados locais do aparelho são apagados (mesma limpeza do "Sair") |

- Com internet, o perfil é **revalidado pelo menos a cada 24 h** (conferência a cada 30 min e ao
  voltar ao app), sem precisar fechar o app. Rebaixamento de cargo vale na hora (o guard de rotas
  lê o perfil novo).
- Se a fazenda do perfil mudar ou virar vazia (membro removido), o escopo antigo do banco local e os
  caches `cache_*` daquela fazenda são apagados (`purgarEscopoLocal`). Os lançamentos ainda não
  enviados (outbox) **não** são apagados automaticamente.
- Registros antigos, sem `validadoEm`, usam `salvoEm`. Relógio do aparelho adiantado mais de 1 dia é
  tratado como "expirado" (exige revalidar).

Fora do escopo desta mudança (ticket separado): revogar as sessões do servidor ao remover/rebaixar
alguém. Hoje o token de quem foi removido continua válido até expirar; o RLS/RPC já negam as escritas.
