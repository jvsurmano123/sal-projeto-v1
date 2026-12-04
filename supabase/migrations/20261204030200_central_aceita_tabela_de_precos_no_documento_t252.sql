ALTER TABLE central.documento DROP CONSTRAINT documento_tipo_ck;
ALTER TABLE central.documento ADD CONSTRAINT documento_tipo_ck CHECK (
  tipo IN (
    'projecao_rebanho', 'pan', 'plano_tatico', 'dieta_planejada', 'calendario_sanitario', 'tratos',
    'planejamento_alimentar', 'metas', 'fechamento_consumo', 'carga_suporte', 'relatorio_visita',
    'retrospectiva', 'dossie_credito', 'tabela_precos'
  )
);
