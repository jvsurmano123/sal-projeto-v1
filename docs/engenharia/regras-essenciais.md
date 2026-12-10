# Regras essenciais

**Única leitura obrigatória, junto com o ticket do seu módulo (D-1028).** O resto de `docs/engenharia/` é consulta.

## 1. Segurança

- **Produção nunca:** não toque em `ayilvxvjutisbaukhmyw`, `vyqhrmmhimrrmdufnzdn` nem `omnbwnwskhckqgekqidx`.
- **Homologação** (`znbkwjirbxcnujlgzkfa`): só leitura.
- **Nenhum segredo literal, nem em teste.** O repositório é público. Antes de cada push:

  `gitleaks git --config .gitleaks.toml --redact --log-opts="origin/main..HEAD" .`
- A chave `service_role` nunca vai para o front-end.
- Toda tabela nova leva RLS e a política `exige_segundo_fator_da_equipe_maxima`.

## 2. Ambiente

- **Na VPS:**
  - `tsc`, testes e build rodam com `pesado <comando>`;
  - nunca rode `supabase start`.
- **Antes do push:** o `tsc` do pacote e os testes mexidos ficam verdes. Faça um push só.
- **Migration:**
  - só acrescenta: nada de `UPDATE`, `DELETE`, `DO`, `DROP` solto, `RENAME` ou `ALTER COLUMN TYPE`;
  - a versão é `20261211` + o horário (`HHMMSS`) do último push.
- A publicação está parada até o dono mandar.

## 3. Padrões

- Siga o `DESIGN.md` e os tokens. Nunca use hex.
- **ADR 0010:** a regra fica no domínio, e o fornecedor só no adaptador.
- Código sem comentário.
- Nada simulado em caminho real. Sem base, a tela mostra "sem base", e não um número inventado.

## 4. Pronto

- Cada critério de aceite tem um teste que roda no CI.
- O PR entra com o CI verde.
- **Revisor:** só segura o PR que toca migration, RLS, auth ou Edge Function. Segura só por segurança ou perda de dado, numa rodada.
- **Perguntas:** só ao coordenador, e só sobre regra de negócio.
- **Relatório ao coordenador:**
  - o PR e o SHA;
  - o que entrou;
  - o que ficou de fora.
