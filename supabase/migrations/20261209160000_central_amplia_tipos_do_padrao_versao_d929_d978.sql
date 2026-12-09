ALTER TABLE central.padrao_versao DROP CONSTRAINT padrao_versao_tipo_ck;

ALTER TABLE central.padrao_versao ADD CONSTRAINT padrao_versao_tipo_ck CHECK (
  tipo IN ('categorias', 'forrageiras', 'parametros_manejo', 'racas', 'causas_morte',
    'fatores', 'modelos_sanitarios', 'metas', 'alertas', 'saude', 'roteiro_visita', 'recomendacoes', 'pops',
    'trilha', 'km_padrao', 'insumos')
);
