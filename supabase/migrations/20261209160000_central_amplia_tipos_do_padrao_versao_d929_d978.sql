ALTER TABLE central.padrao_versao DROP CONSTRAINT padrao_versao_tipo_ck;

ALTER TABLE central.padrao_versao ADD CONSTRAINT padrao_versao_tipo_ck CHECK (
  tipo IN ('categorias', 'forrageiras', 'parametros_manejo', 'racas', 'causas_morte', 'km_padrao', 'insumos')
);
