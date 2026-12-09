ALTER TABLE central.equipe_maxima DROP CONSTRAINT equipe_maxima_papel_ck;
ALTER TABLE central.equipe_maxima ADD CONSTRAINT equipe_maxima_papel_ck
  CHECK (papel IN ('consultor', 'gestor', 'diretoria', 'diretoria_tecnica', 'suporte'));

ALTER TABLE central.convite DROP CONSTRAINT convite_alvo_ck;
ALTER TABLE central.convite ADD CONSTRAINT convite_alvo_ck CHECK (
  CASE alvo
    WHEN 'fazenda' THEN fazenda_id IS NOT NULL AND regiao_id IS NULL AND papel_maxima IS NULL
      AND perfil IN ('gerente', 'capataz', 'vaqueiro', 'suplementador', 'leitura')
      AND (perfil <> 'capataz' OR cardinality(retiros) > 0)
    WHEN 'maxima' THEN fazenda_id IS NULL AND perfil IS NULL AND cardinality(retiros) = 0
      AND (CASE
        WHEN papel_maxima IN ('consultor', 'gestor') THEN regiao_id IS NOT NULL
        WHEN papel_maxima IN ('diretoria', 'diretoria_tecnica', 'suporte') THEN regiao_id IS NULL
        ELSE false
      END)
    ELSE false
  END
);
