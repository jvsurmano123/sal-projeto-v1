-- Cada pessoa criada por um teste ganha uma sessão com o mesmo id dela, como faria o login.
CREATE SCHEMA IF NOT EXISTS apoio_de_teste;

CREATE OR REPLACE FUNCTION apoio_de_teste.abrir_sessao_da_pessoa() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO auth.sessions (id, user_id, created_at, updated_at) VALUES (NEW.id, NEW.id, now(), now())
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS abrir_sessao_da_pessoa_de_teste ON auth.users;
CREATE TRIGGER abrir_sessao_da_pessoa_de_teste AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION apoio_de_teste.abrir_sessao_da_pessoa();
