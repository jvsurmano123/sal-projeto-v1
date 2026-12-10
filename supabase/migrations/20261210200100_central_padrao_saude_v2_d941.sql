SELECT central.publicar_padrao_documental(
  'saude',
  2,
  '{"tipo": "saude", "pesos": [{"id": "resultados", "rotulo": "Resultados (metas do núcleo e opcionais)", "percentual": 40, "restricao": ""}, {"id": "alertas", "rotulo": "Alertas abertos (pesados por gravidade)", "percentual": 25, "restricao": ""}, {"id": "rotina", "rotulo": "Rotina (lançamentos em dia, ações concluídas)", "percentual": 25, "restricao": ""}, {"id": "satisfacao", "rotulo": "Satisfação (NPS + notas rápidas)", "percentual": 10, "restricao": "só gestor e diretoria veem"}], "faixas": {"verde": 70, "amarelo": 40}, "parametros": {"alertaCritico": 20, "alertaDeAtencao": 8, "diasDeLancamentoEmDia": 2, "diasSemLancamentoZeramARotina": 15, "acaoVencida": 20}, "tempos": [{"rotulo": "PAN (plano anual de nutrição)", "horas": "4 h"}, {"rotulo": "Relatório de visita", "horas": "1,5 h"}, {"rotulo": "Planejamento alimentar", "horas": "3 h"}, {"rotulo": "Fechamento mensal", "horas": "2 h"}], "capacidades": [{"rotulo": "Consultor em tempo integral", "horas": "140 h/mês"}, {"rotulo": "Meio período", "horas": "70 h/mês"}, {"rotulo": "Em experiência", "horas": "100 h/mês"}]}'::jsonb,
  DATE '2026-12-10',
  NULL
);
