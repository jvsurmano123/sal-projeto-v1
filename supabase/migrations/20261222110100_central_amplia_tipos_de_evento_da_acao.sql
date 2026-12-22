ALTER TABLE central.evento DROP CONSTRAINT evento_tipo_ck;

ALTER TABLE central.evento ADD CONSTRAINT evento_tipo_ck CHECK (
  tipo IN (
    'lote_criado', 'compra', 'venda', 'abate', 'transferencia', 'transferencia_fazenda', 'nascimento',
    'morte', 'desmama', 'mudanca_categoria', 'pesagem', 'cocho_configurado', 'distribuicao', 'batida',
    'estoque_entrada', 'estoque_baixa', 'estoque_ajuste', 'aplicacao_sanitaria', 'trato_executado',
    'avaliacao_pasto', 'chuva', 'vedacao', 'lote_encerrado', 'contagem_ajustada', 'correcao', 'anulacao',
    'acao_feita', 'acao_comentada', 'pop_lido',
    'visita_aberta', 'roteiro_item', 'observacao', 'odometro_inicial', 'odometro_final', 'visita_encerrada', 'acao_gerada',
    'acao_validada', 'acao_reaberta'
  )
);
