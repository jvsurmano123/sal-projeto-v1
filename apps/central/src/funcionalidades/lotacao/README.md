# Lotação (aba da fazenda)

Tela **T-232 · Carga suporte · 2 épocas · PC · núcleo** (Paper, página `06 · Cliente · Pastagem`), com a barra do documento **T-290** e a publicação (T-291, D-724). Fica em `/fazendas/:fazendaId/lotacao`, atrás da flag `VITE_FLAG_NUCLEO`.

## O que a tela faz

- Alterna **Águas × Seca** (D-911): lê a lotação das duas épocas de uma vez e destaca a escolhida.
- Cartões da fazenda: carga ÷ suporte com a régua das faixas (D-912), suporte nas duas épocas em kg PV/ha e UA/ha, saldo em cabeças nas duas épocas, % de pastos ocupados dentro do suporte e % de lotes no tamanho máximo, com a meta do padrão (CD-20, D-918).
- Tabela por pasto: AEE, suporte nas duas épocas, carga, relação com a faixa, saldo em cabeças e a recomendação do consultor **só nos pastos fora da faixa** (D-099). Peso sem base aparece com "≈" (D-043). Pasto sem parâmetros aparece "A revisar" e lote em pasto desconhecido vira aviso (regra da #336, D-844).
- Recomendação geral, salvar rascunho e publicar: publicar salva o rascunho, mostra o resumo e cria a versão; a versão publicada fica só leitura até "Fazer nova versão".
- Estados: carregando, vazio (sem pastos), sem sinal, erro e sem permissão.

## Como está ligada

`dados/useLotacaoDaFazenda.ts` chama só os casos de uso de `@central/aplicacao` (`lerUsuarioNaFazenda`, `consultarLotacao`, `abrirDocumentoDaLotacao`, `salvarRecomendacaoDaLotacao`, `publicarLotacao`). Enquanto a leitura real (#341) e as Edge Functions (#342, #343) não existem, `app/composicao.ts` liga a Fazenda Exemplo em memória; a troca é a linha `lotacao:` da composição.
