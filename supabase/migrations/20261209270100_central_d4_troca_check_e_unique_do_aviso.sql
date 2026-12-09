ALTER TABLE central.aviso_do_usuario
  DROP CONSTRAINT aviso_do_usuario_origem_ck,
  ADD CONSTRAINT aviso_do_usuario_origem_ck CHECK (origem IN ('alerta', 'pedido_de_aprovacao', 'decisao_do_pedido', 'entrega',
    'lembrete_do_dia', 'nps', 'transferencia_a_receber', 'extrato_de_despesas', 'resposta_do_suporte',
    'acao_atribuida_ou_vencendo', 'padrao_publicado', 'codigo_provisorio'));

ALTER TABLE central.aviso_do_usuario
  DROP CONSTRAINT aviso_do_usuario_usuario_id_origem_origem_id_uq,
  ADD CONSTRAINT aviso_do_usuario_usuario_id_origem_origem_id_uq UNIQUE (usuario_id, origem, origem_id, ocorrencia);
