CREATE SCHEMA seguranca;
REVOKE ALL ON SCHEMA seguranca FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE seguranca.codigo_de_reserva (
  id uuid NOT NULL,
  usuario_id uuid NOT NULL,
  resumo text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  usado_em timestamptz,
  descartado_em timestamptz,
  CONSTRAINT codigo_de_reserva_pk PRIMARY KEY (id),
  CONSTRAINT codigo_de_reserva_usuario_id_fk FOREIGN KEY (usuario_id) REFERENCES central.usuario (id),
  CONSTRAINT codigo_de_reserva_usado_ou_descartado_ck CHECK (usado_em IS NULL OR descartado_em IS NULL)
);

CREATE INDEX codigo_de_reserva_valido_ix ON seguranca.codigo_de_reserva (usuario_id)
  WHERE usado_em IS NULL AND descartado_em IS NULL;

CREATE TRIGGER codigo_de_reserva_recusa_delete BEFORE DELETE ON seguranca.codigo_de_reserva
  FOR EACH ROW EXECUTE FUNCTION central.recusar_delete();

ALTER TABLE seguranca.codigo_de_reserva ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON seguranca.codigo_de_reserva FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION seguranca.sortear_codigo_de_reserva() RETURNS text
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea := extensions.gen_random_bytes(10);
  v_codigo text := '';
BEGIN
  FOR i IN 0..9 LOOP
    v_codigo := v_codigo || substr(v_alfabeto, (get_byte(v_bytes, i) % 32) + 1, 1);
  END LOOP;
  RETURN v_codigo;
END
$$;

CREATE FUNCTION central.gerar_codigos_de_reserva() RETURNS text[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_usuario uuid := auth.uid();
  v_codigo text;
  v_codigos text[] := '{}';
BEGIN
  IF v_usuario IS NULL THEN
    RAISE EXCEPTION 'Entre na Central para gerar os códigos de reserva.' USING ERRCODE = '42501';
  END IF;
  IF coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' THEN
    RAISE EXCEPTION 'Confirme o código do app autenticador antes de gerar os códigos de reserva (D-740).'
      USING ERRCODE = '42501';
  END IF;
  UPDATE seguranca.codigo_de_reserva SET descartado_em = now()
  WHERE usuario_id = v_usuario AND usado_em IS NULL AND descartado_em IS NULL;
  FOR i IN 1..8 LOOP
    v_codigo := seguranca.sortear_codigo_de_reserva();
    INSERT INTO seguranca.codigo_de_reserva (id, usuario_id, resumo)
    VALUES (gen_random_uuid(), v_usuario, extensions.crypt(v_codigo, extensions.gen_salt('bf', 8)));
    v_codigos := v_codigos || (left(v_codigo, 5) || '-' || right(v_codigo, 5));
  END LOOP;
  RETURN v_codigos;
END
$$;

CREATE FUNCTION central.usar_codigo_de_reserva(p_codigo text) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_usuario uuid := auth.uid();
  v_codigo text := upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g'));
  v_id uuid;
BEGIN
  IF v_usuario IS NULL THEN
    RAISE EXCEPTION 'Entre na Central para usar um código de reserva.' USING ERRCODE = '42501';
  END IF;
  SELECT c.id INTO v_id
  FROM seguranca.codigo_de_reserva c
  WHERE c.usuario_id = v_usuario AND c.usado_em IS NULL AND c.descartado_em IS NULL
    AND c.resumo = extensions.crypt(v_codigo, c.resumo)
  LIMIT 1
  FOR UPDATE;
  IF v_id IS NULL THEN
    RETURN false;
  END IF;
  UPDATE seguranca.codigo_de_reserva SET usado_em = now() WHERE id = v_id;
  DELETE FROM auth.mfa_factors WHERE user_id = v_usuario;
  RETURN true;
END
$$;

REVOKE ALL ON FUNCTION seguranca.sortear_codigo_de_reserva() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION central.gerar_codigos_de_reserva() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION central.usar_codigo_de_reserva(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION central.gerar_codigos_de_reserva() TO authenticated;
GRANT EXECUTE ON FUNCTION central.usar_codigo_de_reserva(text) TO authenticated;
