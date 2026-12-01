CREATE SCHEMA central;

REVOKE ALL ON SCHEMA central FROM PUBLIC;
GRANT USAGE ON SCHEMA central TO authenticated, service_role;

CREATE FUNCTION central.recusar_delete() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'central.%: DELETE não é permitido em dado de negócio; inative ou anule (D-826)', TG_TABLE_NAME
    USING ERRCODE = 'restrict_violation';
END
$$;

REVOKE ALL ON FUNCTION central.recusar_delete() FROM PUBLIC, anon, authenticated;

CREATE TABLE central.usuario (
  id uuid NOT NULL,
  nome text NOT NULL,
  telefone text,
  email text,
  tipo text NOT NULL,
  dois_fatores_obrigatorio boolean NOT NULL DEFAULT false,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT usuario_pk PRIMARY KEY (id),
  CONSTRAINT usuario_id_fk FOREIGN KEY (id) REFERENCES auth.users (id),
  CONSTRAINT usuario_tipo_ck CHECK (tipo IN ('maxima', 'fazenda')),
  CONSTRAINT usuario_nome_ck CHECK (btrim(nome) <> '')
);

CREATE TABLE central.cliente (
  id uuid NOT NULL,
  nome text NOT NULL,
  cpf_cnpj text NOT NULL,
  tipo_pessoa text NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  aceite_dados_anonimos_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cliente_pk PRIMARY KEY (id),
  CONSTRAINT cliente_cpf_cnpj_uq UNIQUE (cpf_cnpj),
  CONSTRAINT cliente_tipo_pessoa_ck CHECK (tipo_pessoa IN ('fisica', 'juridica')),
  CONSTRAINT cliente_cpf_cnpj_ck CHECK (
    (tipo_pessoa = 'fisica' AND cpf_cnpj ~ '^[0-9]{11}$')
    OR (tipo_pessoa = 'juridica' AND cpf_cnpj ~ '^[0-9]{14}$')
  ),
  CONSTRAINT cliente_nome_ck CHECK (btrim(nome) <> '')
);

CREATE TABLE central.fazenda (
  id uuid NOT NULL,
  cliente_id uuid NOT NULL,
  nome text NOT NULL,
  municipio text,
  uf text,
  fuso text NOT NULL,
  ativa boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fazenda_pk PRIMARY KEY (id),
  CONSTRAINT fazenda_cliente_id_fk FOREIGN KEY (cliente_id) REFERENCES central.cliente (id),
  CONSTRAINT fazenda_uf_ck CHECK (uf ~ '^[A-Z]{2}$'),
  CONSTRAINT fazenda_fuso_ck CHECK (timezone(fuso, timestamptz '2000-01-01 00:00:00+00') IS NOT NULL),
  CONSTRAINT fazenda_nome_ck CHECK (btrim(nome) <> '')
);

CREATE INDEX fazenda_cliente_id_ix ON central.fazenda (cliente_id);

CREATE TABLE central.usuario_fazenda (
  id uuid NOT NULL,
  usuario_id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  perfil text NOT NULL,
  retiros uuid[] NOT NULL DEFAULT '{}',
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT usuario_fazenda_pk PRIMARY KEY (id),
  CONSTRAINT usuario_fazenda_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES central.usuario (id),
  CONSTRAINT usuario_fazenda_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT usuario_fazenda_usuario_id_fazenda_id_uq UNIQUE (usuario_id, fazenda_id),
  CONSTRAINT usuario_fazenda_perfil_ck CHECK (
    perfil IN ('admin', 'gerente', 'capataz', 'vaqueiro', 'suplementador', 'leitura')
  )
);

CREATE INDEX usuario_fazenda_fazenda_id_ix ON central.usuario_fazenda (fazenda_id);

CREATE TABLE central.vinculo_fazenda (
  id uuid NOT NULL,
  usuario_id uuid NOT NULL,
  fazenda_id uuid NOT NULL,
  papel_vinculo text NOT NULL,
  origem text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vinculo_fazenda_pk PRIMARY KEY (id),
  CONSTRAINT vinculo_fazenda_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES central.usuario (id),
  CONSTRAINT vinculo_fazenda_fazenda_id_fk FOREIGN KEY (fazenda_id) REFERENCES central.fazenda (id),
  CONSTRAINT vinculo_fazenda_usuario_id_fazenda_id_papel_vinculo_uq UNIQUE (usuario_id, fazenda_id, papel_vinculo),
  CONSTRAINT vinculo_fazenda_papel_vinculo_ck CHECK (
    papel_vinculo IN (
      'usuario_fazenda', 'dono_cliente', 'consultor_responsavel', 'consultor_secundario',
      'gestor_regiao', 'diretoria', 'diretoria_tecnica'
    )
  ),
  CONSTRAINT vinculo_fazenda_origem_ck CHECK (
    origem IN ('usuario_fazenda', 'cliente_socio', 'atribuicao_cliente', 'equipe_maxima')
  )
);

CREATE INDEX vinculo_fazenda_fazenda_id_ix ON central.vinculo_fazenda (fazenda_id);

ALTER TABLE central.usuario ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.cliente ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.fazenda ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.usuario_fazenda ENABLE ROW LEVEL SECURITY;
ALTER TABLE central.vinculo_fazenda ENABLE ROW LEVEL SECURITY;

CREATE POLICY vinculo_fazenda_le_os_proprios ON central.vinculo_fazenda
  FOR SELECT TO authenticated
  USING (usuario_id = (SELECT auth.uid()));

CREATE POLICY usuario_le_o_proprio ON central.usuario
  FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()));

CREATE POLICY fazenda_le_por_vinculo ON central.fazenda
  FOR SELECT TO authenticated
  USING (id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE POLICY cliente_le_por_vinculo ON central.cliente
  FOR SELECT TO authenticated
  USING (id IN (
    SELECT f.cliente_id
    FROM central.fazenda f
    JOIN central.vinculo_fazenda vf ON vf.fazenda_id = f.id
    WHERE vf.usuario_id = (SELECT auth.uid())
  ));

CREATE POLICY usuario_fazenda_le_por_vinculo ON central.usuario_fazenda
  FOR SELECT TO authenticated
  USING (fazenda_id IN (SELECT vf.fazenda_id FROM central.vinculo_fazenda vf WHERE vf.usuario_id = (SELECT auth.uid())));

CREATE TRIGGER usuario_recusa_delete BEFORE DELETE ON central.usuario
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER cliente_recusa_delete BEFORE DELETE ON central.cliente
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER fazenda_recusa_delete BEFORE DELETE ON central.fazenda
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER usuario_fazenda_recusa_delete BEFORE DELETE ON central.usuario_fazenda
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

REVOKE ALL ON central.usuario, central.cliente, central.fazenda, central.usuario_fazenda, central.vinculo_fazenda
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.usuario, central.cliente, central.fazenda, central.usuario_fazenda, central.vinculo_fazenda
  TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.usuario, central.cliente, central.fazenda, central.usuario_fazenda
  TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON central.vinculo_fazenda TO service_role;
