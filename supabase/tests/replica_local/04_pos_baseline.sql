-- Privilégios das funções criadas pela 0031 e trigger em auth.users, copiados
-- de produção em 17/11/2026 (pg_proc.proacl, pg_trigger). Roda depois da 0031.
-- Só para testes locais.

SET search_path = public;

-- proacl NULL em produção = EXECUTE para PUBLIC (padrão). Estas têm ACL explícita.
REVOKE EXECUTE ON FUNCTION public.criar_batida(jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.criar_batida(jsonb) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.desarquivar_lote(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.desarquivar_lote(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.listar_pastures_disponiveis(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reverter_transferencia(uuid) TO authenticated, service_role;

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();
