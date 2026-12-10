CREATE POLICY tabela_de_precos_so_quem_ve_reais ON central.documento_versao AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    central.ve_valores_em_reais(fazenda_id)
    OR NOT EXISTS (
      SELECT 1
      FROM central.documento d
      WHERE d.id = documento_versao.documento_id
        AND d.fazenda_id = documento_versao.fazenda_id
        AND d.tipo = 'tabela_precos'
    )
  );
