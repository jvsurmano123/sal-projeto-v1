# Checklist de revisão · modo entrega

> Desde 10/12/2026 (D-1024, D-1025), um PR entra com o CI verde. O revisor só segura um PR que toca migration, RLS, auth ou Edge Function, e só por segurança, perda de dado ou quebra, numa rodada. Os outros PRs ele lê depois do merge e abre uma correção se achar algo grave. As regras estão em [`regras-essenciais.md`](regras-essenciais.md).

- [ ] **Migration:** só acrescenta (D-998). Fica fora `UPDATE`, `DELETE`, `DO`, `DROP` solto, `RENAME`, `ALTER COLUMN TYPE` e `SET NOT NULL`. A versão é maior que a da `main`.
- [ ] **Tabela nova:** tem RLS, a política `exige_segundo_fator_da_equipe_maxima` e o pgTAP.
- [ ] **RLS e auth:** ninguém lê nem grava dado de outra fazenda ou fora do papel (D-058, D-714).
- [ ] **Edge Function:** confere quem chama e o vínculo, valida a entrada e não devolve dado que o papel não vê.
- [ ] **Contrato:** só ganha campo opcional. Nada é removido nem renomeado.
- [ ] **Segredos:** nenhum segredo literal, o gitleaks passou, e a chave `service_role` não vai para o front-end.
- [ ] **Ambientes:** nada aponta para a produção nem para o app atual.
- [ ] **Perda de dado:** nenhum lançamento do campo se perde (offline, fila, autor desativado, conflito).
- [ ] **Corte de 1000:** toda leitura de lista que pode passar de 1000 linhas, por `.from()` ou por `.rpc()` que devolve tabela, pagina com `.range()` e ordem estável (`lerTodasAsPaginas` nas functions, `buscarTodasAsPaginas` no app). Agregado pequeno e `.limit()` de propósito ficam de fora (D2.4.2, ENG-150).
- [ ] **Quebra:** o CI está verde e nenhuma tela ou fluxo do app atual sumiu (D-844).
