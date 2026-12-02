# Tarefa: acabamento da tela da Lotação (#350) e da tela de Pastos (#349)

As telas da Lotação (PR #418, branch `feat/350-lotacao`) e de Pastos (PR #419, branch `feat/349-lista-e-ajuste-do-pasto`) estão na fila do CI. Faltam, segundo os PRs e o Paper:
- Lotação: retiro e forrageira por pasto, dias de cada época, data de fim da vedação e a lista de lotes acima do tamanho máximo (D-918) — amplie o caso de uso `consultarLotacao` para entregar esses dados; **Exportar**; versão **celular** e **tema escuro** (DESIGN.md seção 8 e 14); axe sem violações.
- Pastos: coluna de **cochos**, **Novo pasto**, **Excluir selecionados** (sem DELETE no banco: vira inativação, D-826), edição de **retiro** e **área formada**; Importar KML pode ficar para depois (registre).

Abra uma issue (`gh issue create`, marco Núcleo, rótulos como os da #350) e use `Closes`. **Crie a branch `feat/lotacao-pastos-acabamento` a partir de `origin/feat/350-lotacao`**, integre `origin/feat/349-lista-e-ajuste-do-pasto` e a origin/main por commit de merge. Siga o Paper (get_jsx/get_screenshot) e o DESIGN.md. Migrations novas, se precisar: 20261202235000 em diante. O dono delegou as aprovações (D-924).
