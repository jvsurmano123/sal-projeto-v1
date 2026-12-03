CREATE TABLE central.despesa_do_consultor (
  id uuid NOT NULL,
  consultor_id uuid NOT NULL,
  versao integer NOT NULL,
  dia date NOT NULL,
  categoria text NOT NULL,
  km numeric(9, 1),
  valor numeric(12, 2),
  detalhe text NOT NULL,
  foto_ref text,
  visita_id uuid,
  situacao text NOT NULL,
  motivo text,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT despesa_do_consultor_pk PRIMARY KEY (id),
  CONSTRAINT despesa_do_consultor_consultor_id_fk FOREIGN KEY (consultor_id) REFERENCES central.usuario (id),
  CONSTRAINT despesa_do_consultor_visita_id_fk FOREIGN KEY (visita_id) REFERENCES central.visita (id),
  CONSTRAINT despesa_do_consultor_versao_ck CHECK (versao >= 1),
  CONSTRAINT despesa_do_consultor_categoria_ck CHECK (categoria IN ('km', 'pedagio', 'hospedagem', 'alimentacao', 'outra')),
  CONSTRAINT despesa_do_consultor_km_ck CHECK ((categoria = 'km') = (km IS NOT NULL) AND (km IS NULL OR km > 0)),
  CONSTRAINT despesa_do_consultor_valor_ck CHECK ((categoria = 'km' OR valor IS NOT NULL) AND (valor IS NULL OR valor > 0)),
  CONSTRAINT despesa_do_consultor_foto_ref_ck CHECK (foto_ref IS NULL OR btrim(foto_ref) <> ''),
  CONSTRAINT despesa_do_consultor_situacao_ck CHECK (situacao IN ('lancada', 'anulada')),
  CONSTRAINT despesa_do_consultor_motivo_ck CHECK ((situacao = 'anulada') = (motivo IS NOT NULL AND btrim(motivo) <> ''))
);
CREATE INDEX despesa_do_consultor_consultor_id_dia_ix ON central.despesa_do_consultor (consultor_id, dia);
CREATE INDEX despesa_do_consultor_visita_id_ix ON central.despesa_do_consultor (visita_id) WHERE visita_id IS NOT NULL;

ALTER TABLE central.despesa_do_consultor ENABLE ROW LEVEL SECURITY;
CREATE POLICY despesa_do_consultor_le_as_proprias ON central.despesa_do_consultor
  FOR SELECT TO authenticated
  USING (consultor_id = (SELECT auth.uid()));
CREATE POLICY despesa_do_consultor_le_as_da_equipe ON central.despesa_do_consultor
  FOR SELECT TO authenticated
  USING (consultor_id IN (SELECT central.pessoas_da_equipe_que_vejo()));
CREATE POLICY exige_segundo_fator_da_equipe_maxima ON central.despesa_do_consultor AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT central.sessao_cumpre_o_segundo_fator()));
CREATE TRIGGER despesa_do_consultor_recusa_delete BEFORE DELETE ON central.despesa_do_consultor
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();
CREATE TRIGGER despesa_do_consultor_audita AFTER INSERT OR UPDATE ON central.despesa_do_consultor
  FOR EACH ROW EXECUTE FUNCTION central.auditar_escrita();
REVOKE ALL ON central.despesa_do_consultor FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON central.despesa_do_consultor TO authenticated;
GRANT SELECT, INSERT, UPDATE ON central.despesa_do_consultor TO service_role;

CREATE FUNCTION central.guardar_despesa_do_consultor(
  p_chave uuid, p_autor_id uuid, p_versao_esperada integer, p_conteudo jsonb, p_linha jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_linha central.despesa_do_consultor;
BEGIN
  IF NOT central.abrir_comando_da_gestao(p_chave, p_autor_id, 'despesa_do_consultor', p_conteudo, (p_linha ->> 'id')::uuid) THEN
    RETURN;
  END IF;
  v_linha := jsonb_populate_record(NULL::central.despesa_do_consultor, p_linha || jsonb_build_object('criado_em', now()));
  IF v_linha.consultor_id <> p_autor_id THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: só a própria pessoa grava a despesa' USING ERRCODE = 'check_violation';
  END IF;
  IF v_linha.visita_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM central.visita v WHERE v.id = v_linha.visita_id AND v.consultor_id = p_autor_id
  ) THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: a visita é de outro consultor' USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF p_versao_esperada = 0 THEN
    INSERT INTO central.despesa_do_consultor SELECT v_linha.*;
    RETURN;
  END IF;
  UPDATE central.despesa_do_consultor t SET versao = v_linha.versao,
    dia = v_linha.dia,
    categoria = v_linha.categoria,
    km = v_linha.km,
    valor = v_linha.valor,
    detalhe = v_linha.detalhe,
    foto_ref = v_linha.foto_ref,
    visita_id = v_linha.visita_id,
    situacao = v_linha.situacao,
    motivo = v_linha.motivo
  WHERE t.id = v_linha.id AND t.versao = p_versao_esperada AND t.consultor_id = p_autor_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'central.despesa_do_consultor: o registro % mudou depois da leitura', v_linha.id USING ERRCODE = 'serialization_failure';
  END IF;
END
$$;

REVOKE ALL ON FUNCTION central.guardar_despesa_do_consultor(uuid, uuid, integer, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION central.guardar_despesa_do_consultor(uuid, uuid, integer, jsonb, jsonb) TO service_role;
