# Tarefa: issue #355 · PDF de entrega da lotação, do planejamento forrageiro e do PAN (T-293)

Implemente a issue #355 (`gh issue view 355`, épico #310). Layout desenhado na #311 (Paper; leia o diário em docs/produto/central-maxima/prototipos/ se houver e use get_jsx/get_screenshot do Paper). Logo original (D-859, DESIGN.md seção 16). R$ no PDF (D-922); "sem preço"/"sem peso do saco" quando faltar (D-921).

Dependências ainda em PR (fila do CI): #416 (tabela `entrega`, bucket privado `entrega`, branch `feat/318-documentos-lotacao-forrageiro-entrega`) e #424 (Edge Functions salvar-rascunho/publicar-documento, branch `feat/343-functions-documentos-nucleo`, que já contém a #416 e a #413). **Crie a branch `feat/355-pdf-de-entrega` a partir de `origin/feat/343-functions-documentos-nucleo`** e integre a origin/main por commit de merge. Migrations novas: use versão 20261202233000 em diante (220000-220400 = #416, 230000 = #409, 231000 = #423, 232000 = #424).

Escolha a forma de gerar o PDF (no servidor, Edge Function, de preferência sem navegador headless; use o Context7 antes de instalar qualquer dependência, versão exata). Teste que os números do PDF batem com a versão publicada. O dono delegou as aprovações (D-924).
