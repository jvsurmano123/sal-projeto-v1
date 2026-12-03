INSERT INTO central.padrao_versao (id, tipo, numero, notas) VALUES
  ('5a0000d0-0000-4000-8000-000000000030', 'fatores', 1,
   'Versão 1 provisória: valores do protótipo aprovado no Paper (Central Máxima), até a revisão da diretoria técnica.'),
  ('5a0000d0-0000-4000-8000-000000000031', 'modelos_sanitarios', 1,
   'Versão 1 provisória: valores do protótipo aprovado no Paper (Central Máxima), até a revisão da diretoria técnica.'),
  ('5a0000d0-0000-4000-8000-000000000032', 'metas', 1,
   'Versão 1 provisória: valores do protótipo aprovado no Paper (Central Máxima), até a revisão da diretoria técnica.'),
  ('5a0000d0-0000-4000-8000-000000000033', 'alertas', 1,
   'Versão 1 provisória: valores do protótipo aprovado no Paper (Central Máxima), até a revisão da diretoria técnica.'),
  ('5a0000d0-0000-4000-8000-000000000034', 'saude', 1,
   'Versão 1 provisória: valores do protótipo aprovado no Paper (Central Máxima), até a revisão da diretoria técnica.'),
  ('5a0000d0-0000-4000-8000-000000000035', 'roteiro_visita', 1,
   'Versão 1 provisória: valores do protótipo aprovado no Paper (Central Máxima), até a revisão da diretoria técnica.'),
  ('5a0000d0-0000-4000-8000-000000000036', 'recomendacoes', 1,
   'Versão 1 provisória: valores do protótipo aprovado no Paper (Central Máxima), até a revisão da diretoria técnica.'),
  ('5a0000d0-0000-4000-8000-000000000037', 'pops', 1,
   'Versão 1 provisória: valores do protótipo aprovado no Paper (Central Máxima), até a revisão da diretoria técnica.'),
  ('5a0000d0-0000-4000-8000-000000000038', 'trilha', 1,
   'Versão 1 provisória: valores do protótipo aprovado no Paper (Central Máxima), até a revisão da diretoria técnica.');

INSERT INTO central.padrao_documento (id, padrao_versao_id, padrao_tipo, conteudo) VALUES
  ('5a0000d1-0000-4000-8000-000000000030', '5a0000d0-0000-4000-8000-000000000030', 'fatores',
   '{"tipo": "fatores", "fatores": [{"escore": 1, "rotulo": "muito magro", "fator": 1.15}, {"escore": 2, "rotulo": "magro", "fator": 1.1}, {"escore": 3, "rotulo": "bom", "fator": 1}, {"escore": 4, "rotulo": "gordo", "fator": 0.95}, {"escore": 5, "rotulo": "muito gordo", "fator": 0.9}], "tolerancias": [{"id": "mineral-80", "suplemento": "Mineral 80 (seca)", "minimo": 60, "maximo": 120, "observacao": "—"}, {"id": "proteinado", "suplemento": "Proteinado 0,1 % PV", "minimo": 250, "maximo": 500, "observacao": "Usado na validação da T-511"}, {"id": "proteico-energetico", "suplemento": "Proteico-energético 0,3 %", "minimo": 900, "maximo": 1200, "observacao": "—"}]}'),
  ('5a0000d1-0000-4000-8000-000000000031', '5a0000d0-0000-4000-8000-000000000031', 'modelos_sanitarios',
   '{"tipo": "modelos_sanitarios", "itens": [{"id": "brucelose", "procedimento": "Brucelose (B19)", "publico": "Bezerra · 3 a 8 meses", "meses": "mai e nov", "obrigatoriedade": "GO, MT · com atestado"}, {"id": "raiva", "procedimento": "Raiva", "publico": "Todo o rebanho · reforço anual", "meses": "abr", "obrigatoriedade": "Não (recomendada)"}, {"id": "clostridioses", "procedimento": "Clostridioses", "publico": "Bezerro(a) · desmama + 30 d", "meses": "conforme a desmama", "obrigatoriedade": "Não"}, {"id": "vermifugacao", "procedimento": "Vermifugação estratégica", "publico": "Garrote e novilha", "meses": "mai · jul · set", "obrigatoriedade": "Não"}]}'),
  ('5a0000d1-0000-4000-8000-000000000032', '5a0000d0-0000-4000-8000-000000000032', 'metas',
   '{"tipo": "metas", "indicadores": [{"id": "gmd", "nome": "GMD", "unidade": "kg/cab/dia", "logica": "Maior é melhor", "grupo": "nucleo", "faixas": [{"estado": "danger", "texto": "Crítico < 80%", "peso": 20}, {"estado": "warning", "texto": "Atenção 80–99%", "peso": 20}, {"estado": "ok", "texto": "Na meta ≥ 100%", "peso": 60}]}, {"id": "mortalidade", "nome": "Mortalidade", "unidade": "% ao ano", "logica": "Menor é melhor", "grupo": "nucleo", "faixas": [{"estado": "ok", "texto": "Na meta ≤ 100%", "peso": 45}, {"estado": "warning", "texto": "Atenção até 150%", "peso": 25}, {"estado": "danger", "texto": "Crítico > 150%", "peso": 30}]}, {"id": "consumo", "nome": "Consumo de suplemento", "unidade": "g/cab/dia vs PAN", "logica": "Perto é melhor", "grupo": "nucleo", "faixas": [{"estado": "danger", "texto": "< 75%", "peso": 20}, {"estado": "warning", "texto": "75–89%", "peso": 15}, {"estado": "ok", "texto": "90–110%", "peso": 30}, {"estado": "warning", "texto": "111–125%", "peso": 15}, {"estado": "danger", "texto": "> 125%", "peso": 20}]}, {"id": "lotacao", "nome": "Taxa de lotação", "unidade": "UA/ha vs capacidade", "logica": "Perto é melhor", "grupo": "nucleo", "faixas": [{"estado": "warning", "texto": "< 70% subpastejo", "peso": 25}, {"estado": "ok", "texto": "70–100%", "peso": 45}, {"estado": "danger", "texto": "> 100% superlotado", "peso": 30}]}]}'),
  ('5a0000d1-0000-4000-8000-000000000033', '5a0000d0-0000-4000-8000-000000000033', 'alertas',
   '{"tipo": "alertas", "itens": [{"id": "consumo-abaixo", "alerta": "Consumo abaixo do PAN", "limite": "−20 % por 7 dias", "gravidade": "warning", "prazo": "7"}, {"id": "mortalidade", "alerta": "Mortalidade acima da meta", "limite": "> 2 % ao ano (12 meses)", "gravidade": "danger", "prazo": "3"}, {"id": "estoque", "alerta": "Estoque acaba antes da compra", "limite": "dura < 10 dias", "gravidade": "warning", "prazo": "5"}, {"id": "entrega-atrasada", "alerta": "Entrega do consultor atrasada", "limite": "passou da data combinada", "gravidade": "warning", "prazo": "PAN 15 · fechamento 10"}]}'),
  ('5a0000d1-0000-4000-8000-000000000034', '5a0000d0-0000-4000-8000-000000000034', 'saude',
   '{"tipo": "saude", "pesos": [{"id": "resultados", "rotulo": "Resultados (metas do núcleo e opcionais)", "percentual": 45, "restricao": ""}, {"id": "alertas", "rotulo": "Alertas abertos (pesados por gravidade)", "percentual": 25, "restricao": ""}, {"id": "rotina", "rotulo": "Rotina (lançamentos em dia, ações concluídas)", "percentual": 15, "restricao": ""}, {"id": "satisfacao", "rotulo": "Satisfação (NPS + notas rápidas)", "percentual": 15, "restricao": "só gestor e diretoria veem"}], "tempos": [{"rotulo": "PAN (plano anual de nutrição)", "horas": "4 h"}, {"rotulo": "Relatório de visita", "horas": "1,5 h"}, {"rotulo": "Planejamento alimentar", "horas": "3 h"}, {"rotulo": "Fechamento mensal", "horas": "2 h"}], "capacidades": [{"rotulo": "Consultor em tempo integral", "horas": "140 h/mês"}, {"rotulo": "Meio período", "horas": "70 h/mês"}, {"rotulo": "Em experiência", "horas": "100 h/mês"}]}'),
  ('5a0000d1-0000-4000-8000-000000000035', '5a0000d0-0000-4000-8000-000000000035', 'roteiro_visita',
   '{"tipo": "roteiro_visita", "tiposDeResposta": ["Ok · Atenção · Problema", "Número · alvo", "Calculado pelo sistema · confirmar", "Número (cm) · por pasto", "Escala 0–5"], "secoes": [{"id": "cocho", "titulo": "1 · Cocho e suplemento", "itens": [{"id": "cocho-limpo", "pergunta": "Cocho limpo e sem sobra velha", "tipo": "Ok · Atenção · Problema", "detalheDoTipo": "Ok · Atenção · Problema", "marca": "Foto se problema", "sugereAcao": "nao", "fotoObrigatoria": "nao", "recomendacaoLigada": "Limpar e cobrir cocho"}, {"id": "espaco-cocho", "pergunta": "Espaço de cocho por cabeça (cm)", "tipo": "Número · alvo", "detalheDoTipo": "Número · alvo ≥ 30", "marca": "Gera ação se < alvo", "sugereAcao": "sim", "fotoObrigatoria": "nao", "recomendacaoLigada": ""}]}, {"id": "pastagem", "titulo": "2 · Pastagem", "itens": [{"id": "altura-pasto", "pergunta": "Altura do pasto na entrada e na saída", "tipo": "Número (cm) · por pasto", "detalheDoTipo": "Número (cm) · por pasto", "marca": "Foto obrigatória", "sugereAcao": "nao", "fotoObrigatoria": "sim", "recomendacaoLigada": "Vedar pasto para recuperar"}, {"id": "invasoras", "pergunta": "Invasoras (nível 0 a 5)", "tipo": "Escala 0–5", "detalheDoTipo": "Escala 0–5", "marca": "Gera ação se ≥ 3", "sugereAcao": "sim", "fotoObrigatoria": "nao", "recomendacaoLigada": ""}]}]}'),
  ('5a0000d1-0000-4000-8000-000000000036', '5a0000d0-0000-4000-8000-000000000036', 'recomendacoes',
   '{"tipo": "recomendacoes", "itens": [{"id": "limpar-cocho", "titulo": "Limpar e cobrir cocho", "area": "Cocho", "gatilho": "Cocho \"problema\" · sujo ou molhado", "texto": "Retirar sobra molhada e cobrir antes das águas; refazer a leitura em 7 dias."}, {"id": "vedar-pasto", "titulo": "Vedar pasto para recuperar", "area": "Pasto", "gatilho": "Altura de saída < 15 cm", "texto": "Tirar o lote e vedar por 30 a 45 dias; avaliar de novo na próxima visita."}, {"id": "ajustar-cocho", "titulo": "Ajustar quantidade no cocho", "area": "Nutrição", "gatilho": "Consumo fora da tolerância", "texto": "Rever sacos por dia com o suplementador; conferir a contagem de cabeças."}]}'),
  ('5a0000d1-0000-4000-8000-000000000037', '5a0000d0-0000-4000-8000-000000000037', 'pops',
   '{"tipo": "pops", "pops": [{"codigo": "POP-07", "titulo": "Fabricação de proteinado (batida)", "blocos": [{"tipo": "texto", "texto": "Para que serve: garantir a mistura certa do Proteinado Seca 40 na fábrica da fazenda. Use para batidas de 1.000 kg."}, {"tipo": "passo", "texto": "Pese o núcleo (400 kg) e o milho moído (600 kg) separados.", "foto": ""}, {"tipo": "passo", "texto": "Coloque metade do milho, depois o núcleo, depois o resto do milho.", "foto": ""}, {"tipo": "atencao", "texto": "Atenção: não misture ureia sem orientação do consultor."}, {"tipo": "passo", "texto": "Misture por 5 minutos e lance a batida no app (Batida).", "foto": ""}], "moduloDoCampo": "Batida", "quemVe": ["Suplementador", "Capataz"], "midia": "", "vinculo": "Insumo: Proteinado Seca 40 (T-604)"}]}'),
  ('5a0000d1-0000-4000-8000-000000000038', '5a0000d0-0000-4000-8000-000000000038', 'trilha',
   '{"tipo": "trilha", "artigos": [{"id": "ler-pbc", "titulo": "Como ler o PBC", "trilha": "Primeiro mês", "publico": "Consultor novo"}, {"id": "pan-seca", "titulo": "Montar o PAN da seca", "trilha": "Primeiro mês", "publico": "Consultor novo"}, {"id": "distribuicao-sem-sinal", "titulo": "Lançar a distribuição sem sinal", "trilha": "Ajuda do app", "publico": "Fazenda"}]}');

UPDATE central.padrao_versao
SET estado = 'publicada', vigente_desde = '2026-12-03', publicado_em = '2026-12-03 12:00:00+00'
WHERE id IN (
  '5a0000d0-0000-4000-8000-000000000030',
  '5a0000d0-0000-4000-8000-000000000031',
  '5a0000d0-0000-4000-8000-000000000032',
  '5a0000d0-0000-4000-8000-000000000033',
  '5a0000d0-0000-4000-8000-000000000034',
  '5a0000d0-0000-4000-8000-000000000035',
  '5a0000d0-0000-4000-8000-000000000036',
  '5a0000d0-0000-4000-8000-000000000037',
  '5a0000d0-0000-4000-8000-000000000038'
);
