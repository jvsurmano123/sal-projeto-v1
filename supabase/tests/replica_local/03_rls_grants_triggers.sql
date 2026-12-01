-- RLS, policies, privilégios e triggers, copiados de produção em 17/11/2026
-- (pg_policies, pg_class.relacl, pg_proc.proacl, pg_trigger).
-- Roda depois de 02_funcoes_producao.sql e ANTES da 0031 (assim a 0031 encontra
-- as policies já criadas, como em produção). Privilégios das funções da 0031 e o
-- trigger de auth.users ficam em 04_pos_baseline.sql. Só para testes locais.

SET search_path = public;

-- ─── RLS ligada em todas as tabelas ─────────────────────────────────────────
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

-- ─── Privilégios de tabela (relacl de produção) ─────────────────────────────
-- Tabelas com relacl NULL em produção (só o dono acessa): _supabase_keepalive,
-- mortes, notificacoes, pasture_assessments, pasture_bloqueios, sync_logs.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated, service_role;
GRANT ALL ON public.birth_details, public.breeds, public.confinement_data, public.distributions,
  public.farms, public.pastures, public.profiles, public.replacement_data, public.retiros,
  public.supplements, public.transferencias_aprovacoes TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.births, public.daily_snapshots,
  public.supplement_batch_ingredients, public.supplement_batches, public.supplement_formulas,
  public.supplement_ingredients TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, TRUNCATE, REFERENCES, TRIGGER ON public.lots TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reservoirs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.retiro_capatazes TO authenticated;
GRANT SELECT ON public.retiro_capatazes TO anon;
GRANT ALL ON public.retiro_capatazes, public.transferencias_aprovacoes TO service_role;
GRANT SELECT, DELETE ON public.transferencias TO authenticated;
GRANT SELECT ON public.transferencias TO anon;

-- ─── Privilégios de função (proacl de produção) ─────────────────────────────
-- proacl NULL = EXECUTE para PUBLIC (padrão). As abaixo têm ACL explícita sem PUBLIC.
REVOKE EXECUTE ON FUNCTION public.excluir_lote(uuid, text, boolean) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.excluir_lote(uuid, text, boolean) TO authenticated, service_role;

-- ─── Triggers ───────────────────────────────────────────────────────────────
CREATE TRIGGER update_distributions_updated_at BEFORE UPDATE ON public.distributions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trigger_pasture_assessments_updated_at BEFORE UPDATE ON public.pasture_assessments FOR EACH ROW EXECUTE FUNCTION update_pasture_assessments_updated_at();
CREATE TRIGGER trigger_limpar_bloqueios BEFORE INSERT OR UPDATE ON public.pasture_bloqueios FOR EACH STATEMENT EXECUTE FUNCTION limpar_bloqueios_expirados();
CREATE TRIGGER update_supplements_updated_at BEFORE UPDATE ON public.supplements FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ─── Policies ───────────────────────────────────────────────────────────────
CREATE POLICY "Usuarios da fazenda podem deletar detalhes de nascimento" ON public.birth_details AS PERMISSIVE FOR DELETE TO public USING ((EXISTS ( SELECT 1
   FROM births
  WHERE ((births.id = birth_details.birth_id) AND (births.farm_id = get_user_farm_id(auth.uid()))))));
CREATE POLICY "Usuarios da fazenda podem inserir detalhes de nascimento" ON public.birth_details AS PERMISSIVE FOR INSERT TO public WITH CHECK ((EXISTS ( SELECT 1
   FROM births
  WHERE ((births.id = birth_details.birth_id) AND (births.farm_id = get_user_farm_id(auth.uid()))))));
CREATE POLICY "Usuarios da fazenda podem ver detalhes de nascimento" ON public.birth_details AS PERMISSIVE FOR SELECT TO public USING ((EXISTS ( SELECT 1
   FROM births
  WHERE ((births.id = birth_details.birth_id) AND (births.farm_id = get_user_farm_id(auth.uid()))))));
CREATE POLICY delete_births ON public.births AS PERMISSIVE FOR DELETE TO public USING ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY insert_births ON public.births AS PERMISSIVE FOR INSERT TO public WITH CHECK ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY update_births ON public.births AS PERMISSIVE FOR UPDATE TO public USING ((farm_id = get_user_farm_id(auth.uid()))) WITH CHECK ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY view_births ON public.births AS PERMISSIVE FOR SELECT TO public USING ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY "Usuarios da fazenda podem deletar racas" ON public.breeds AS PERMISSIVE FOR DELETE TO public USING ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY "Usuarios da fazenda podem inserir racas" ON public.breeds AS PERMISSIVE FOR INSERT TO public WITH CHECK ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY "Usuarios da fazenda podem ver racas" ON public.breeds AS PERMISSIVE FOR SELECT TO public USING ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY "Admin/Controller delete confinement" ON public.confinement_data AS PERMISSIVE FOR DELETE TO public USING (((farm_id = get_user_farm_id(auth.uid())) AND (get_user_role(auth.uid()) = ANY (ARRAY['admin'::text, 'controller'::text]))));
CREATE POLICY "Admin/Controller insert confinement" ON public.confinement_data AS PERMISSIVE FOR INSERT TO public WITH CHECK (((farm_id = get_user_farm_id(auth.uid())) AND (get_user_role(auth.uid()) = ANY (ARRAY['admin'::text, 'controller'::text]))));
CREATE POLICY "Admin/Controller update confinement" ON public.confinement_data AS PERMISSIVE FOR UPDATE TO public USING (((farm_id = get_user_farm_id(auth.uid())) AND (get_user_role(auth.uid()) = ANY (ARRAY['admin'::text, 'controller'::text])))) WITH CHECK (((farm_id = get_user_farm_id(auth.uid())) AND (get_user_role(auth.uid()) = ANY (ARRAY['admin'::text, 'controller'::text]))));
CREATE POLICY "Users view same-farm confinement" ON public.confinement_data AS PERMISSIVE FOR SELECT TO public USING ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY "Users insert same-farm snapshots" ON public.daily_snapshots AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY "Users view same-farm snapshots" ON public.daily_snapshots AS PERMISSIVE FOR SELECT TO authenticated USING ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY "Users insert same-farm distributions" ON public.distributions AS PERMISSIVE FOR INSERT TO public WITH CHECK ((EXISTS ( SELECT 1
   FROM ((lots l
     JOIN pastures p ON ((l.pasture_id = p.id)))
     JOIN retiros r ON ((p.retiro_id = r.id)))
  WHERE ((l.id = distributions.lot_id) AND (r.farm_id = get_user_farm_id(auth.uid())) AND ((get_user_role(auth.uid()) = 'admin'::text) OR ((get_user_role(auth.uid()) = 'foreman'::text) AND (EXISTS ( SELECT 1
           FROM retiro_capatazes rc
          WHERE ((rc.retiro_id = p.retiro_id) AND (rc.profile_id = auth.uid()))))) OR (get_user_role(auth.uid()) = ANY (ARRAY['cowboy'::text, 'supplementer'::text])))))));
CREATE POLICY "Users view same-farm distributions" ON public.distributions AS PERMISSIVE FOR SELECT TO public USING ((EXISTS ( SELECT 1
   FROM (lots l
     LEFT JOIN pastures p ON ((p.id = l.pasture_id)))
  WHERE ((l.id = distributions.lot_id) AND (l.farm_id = get_user_farm_id(auth.uid())) AND ((get_user_role(auth.uid()) = ANY (ARRAY['admin'::text, 'controller'::text])) OR (NOT (EXISTS ( SELECT 1
           FROM profiles
          WHERE ((profiles.id = auth.uid()) AND (profiles.role = 'foreman'::text))))) OR (EXISTS ( SELECT 1
           FROM retiro_capatazes rc
          WHERE ((rc.retiro_id = p.retiro_id) AND (rc.profile_id = auth.uid())))))))));
CREATE POLICY distributions_anon_select ON public.distributions AS PERMISSIVE FOR SELECT TO anon USING (true);
CREATE POLICY distributions_delete_admin ON public.distributions AS PERMISSIVE FOR DELETE TO authenticated USING (((lot_id IN ( SELECT lots.id
   FROM lots
  WHERE (lots.farm_id = ( SELECT p.farm_id
           FROM profiles p
          WHERE (p.id = auth.uid()))))) AND (( SELECT p.role
   FROM profiles p
  WHERE (p.id = auth.uid())) = 'admin'::text)));
CREATE POLICY "Owners and members can view farms" ON public.farms AS PERMISSIVE FOR SELECT TO authenticated USING (((owner_id = auth.uid()) OR (id IN ( SELECT profiles.farm_id
   FROM profiles
  WHERE (profiles.id = auth.uid())))));
CREATE POLICY "Owners can manage their farms" ON public.farms AS PERMISSIVE FOR ALL TO authenticated USING ((owner_id = auth.uid())) WITH CHECK ((owner_id = auth.uid()));
CREATE POLICY "Users manage same-farm lots" ON public.lots AS PERMISSIVE FOR ALL TO public USING (((farm_id = get_user_farm_id(auth.uid())) AND ((get_user_role(auth.uid()) = 'admin'::text) OR ((get_user_role(auth.uid()) = 'foreman'::text) AND (EXISTS ( SELECT 1
   FROM (pastures p
     JOIN retiro_capatazes rc ON ((rc.retiro_id = p.retiro_id)))
  WHERE ((p.id = lots.pasture_id) AND (rc.profile_id = auth.uid()))))))));
CREATE POLICY "Users view same-farm lots" ON public.lots AS PERMISSIVE FOR SELECT TO public USING (((farm_id = get_user_farm_id(auth.uid())) AND ((get_user_role(auth.uid()) = ANY (ARRAY['admin'::text, 'controller'::text])) OR (NOT (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = 'foreman'::text))))) OR (EXISTS ( SELECT 1
   FROM (pastures p
     JOIN retiro_capatazes rc ON ((rc.retiro_id = p.retiro_id)))
  WHERE ((p.id = lots.pasture_id) AND (rc.profile_id = auth.uid())))))));
CREATE POLICY lots_anon_select ON public.lots AS PERMISSIVE FOR SELECT TO anon USING (true);
CREATE POLICY "Admins delete same-farm mortes" ON public.mortes AS PERMISSIVE FOR DELETE TO authenticated USING (((get_user_role(auth.uid()) = 'admin'::text) AND (farm_id = get_user_farm_id(auth.uid()))));
CREATE POLICY "Users insert same-farm mortes" ON public.mortes AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY "Users view same-farm mortes" ON public.mortes AS PERMISSIVE FOR SELECT TO authenticated USING ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY allow_anon_read_mortes ON public.mortes AS PERMISSIVE FOR SELECT TO anon USING (true);
CREATE POLICY "System insert notificacoes" ON public.notificacoes AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Users delete own notificacoes" ON public.notificacoes AS PERMISSIVE FOR DELETE TO authenticated USING ((usuario_id = auth.uid()));
CREATE POLICY "Users update own notificacoes" ON public.notificacoes AS PERMISSIVE FOR UPDATE TO authenticated USING ((usuario_id = auth.uid())) WITH CHECK ((usuario_id = auth.uid()));
CREATE POLICY "Users update own notifications" ON public.notificacoes AS PERMISSIVE FOR UPDATE TO public USING ((usuario_id = auth.uid())) WITH CHECK ((usuario_id = auth.uid()));
CREATE POLICY "Users view own notificacoes" ON public.notificacoes AS PERMISSIVE FOR SELECT TO authenticated USING ((usuario_id = auth.uid()));
CREATE POLICY "Users view own notifications" ON public.notificacoes AS PERMISSIVE FOR SELECT TO public USING ((usuario_id = auth.uid()));
CREATE POLICY notificacoes_select_own ON public.notificacoes AS PERMISSIVE FOR SELECT TO authenticated USING ((usuario_id = auth.uid()));
CREATE POLICY "Usuarios podem atualizar avaliacoes da sua fazenda" ON public.pasture_assessments AS PERMISSIVE FOR UPDATE TO authenticated USING ((farm_id = get_user_farm_id(auth.uid()))) WITH CHECK ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY "Usuarios podem deletar avaliacoes da sua fazenda" ON public.pasture_assessments AS PERMISSIVE FOR DELETE TO authenticated USING ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY "Usuarios podem inserir avaliacoes da sua fazenda" ON public.pasture_assessments AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY "Usuarios veem avaliacoes da sua fazenda" ON public.pasture_assessments AS PERMISSIVE FOR SELECT TO authenticated USING ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY "Users manage same-farm pasture locks" ON public.pasture_bloqueios AS PERMISSIVE FOR ALL TO public USING ((EXISTS ( SELECT 1
   FROM (pastures p
     JOIN retiros r ON ((p.retiro_id = r.id)))
  WHERE ((p.id = pasture_bloqueios.pasture_id) AND (r.farm_id = get_user_farm_id(auth.uid()))))));
CREATE POLICY "Users view same-farm pasture locks" ON public.pasture_bloqueios AS PERMISSIVE FOR SELECT TO public USING ((EXISTS ( SELECT 1
   FROM (pastures p
     JOIN retiros r ON ((p.retiro_id = r.id)))
  WHERE ((p.id = pasture_bloqueios.pasture_id) AND (r.farm_id = get_user_farm_id(auth.uid()))))));
CREATE POLICY "Usuarios delete own pasture_bloqueios" ON public.pasture_bloqueios AS PERMISSIVE FOR DELETE TO authenticated USING ((usuario_id = auth.uid()));
CREATE POLICY "Usuarios insert own pasture_bloqueios" ON public.pasture_bloqueios AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((usuario_id = auth.uid()));
CREATE POLICY "Usuarios view pasture_bloqueios" ON public.pasture_bloqueios AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM (profiles p
     JOIN retiros r ON ((r.id = ( SELECT pastures.retiro_id
           FROM pastures
          WHERE (pastures.id = pasture_bloqueios.pasture_id)))))
  WHERE ((p.id = auth.uid()) AND (p.farm_id = r.farm_id)))));
CREATE POLICY "Users manage same-farm pastures" ON public.pastures AS PERMISSIVE FOR ALL TO public USING ((EXISTS ( SELECT 1
   FROM retiros r
  WHERE ((r.id = pastures.retiro_id) AND (r.farm_id = get_user_farm_id(auth.uid())) AND ((get_user_role(auth.uid()) = 'admin'::text) OR ((get_user_role(auth.uid()) = 'foreman'::text) AND (EXISTS ( SELECT 1
           FROM retiro_capatazes rc
          WHERE ((rc.retiro_id = pastures.retiro_id) AND (rc.profile_id = auth.uid()))))))))));
CREATE POLICY "Users view same-farm pastures" ON public.pastures AS PERMISSIVE FOR SELECT TO public USING ((EXISTS ( SELECT 1
   FROM retiros r
  WHERE ((r.id = pastures.retiro_id) AND (r.farm_id = get_user_farm_id(auth.uid())) AND ((get_user_role(auth.uid()) = ANY (ARRAY['admin'::text, 'controller'::text])) OR (NOT (EXISTS ( SELECT 1
           FROM profiles
          WHERE ((profiles.id = auth.uid()) AND (profiles.role = 'foreman'::text))))) OR (EXISTS ( SELECT 1
           FROM retiro_capatazes rc
          WHERE ((rc.retiro_id = pastures.retiro_id) AND (rc.profile_id = auth.uid())))))))));
CREATE POLICY pastures_anon_select ON public.pastures AS PERMISSIVE FOR SELECT TO anon USING (true);
CREATE POLICY "Admins update same-farm profiles" ON public.profiles AS PERMISSIVE FOR UPDATE TO authenticated USING (((get_user_role(auth.uid()) = 'admin'::text) AND (farm_id = get_user_farm_id(auth.uid())) AND (farm_id IS NOT NULL))) WITH CHECK (((get_user_role(auth.uid()) = 'admin'::text) AND (farm_id = get_user_farm_id(auth.uid()))));
CREATE POLICY "Members view same-farm profiles" ON public.profiles AS PERMISSIVE FOR SELECT TO public USING (((farm_id = get_user_farm_id(auth.uid())) AND (farm_id IS NOT NULL)));
CREATE POLICY "Users insert own profile" ON public.profiles AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((id = auth.uid()));
CREATE POLICY "Users update own profile" ON public.profiles AS PERMISSIVE FOR UPDATE TO authenticated USING ((id = auth.uid())) WITH CHECK ((id = auth.uid()));
CREATE POLICY "Users view own profile" ON public.profiles AS PERMISSIVE FOR SELECT TO public USING ((id = auth.uid()));
CREATE POLICY "Admin/Controller delete replacement" ON public.replacement_data AS PERMISSIVE FOR DELETE TO public USING (((farm_id = get_user_farm_id(auth.uid())) AND (get_user_role(auth.uid()) = ANY (ARRAY['admin'::text, 'controller'::text]))));
CREATE POLICY "Admin/Controller insert replacement" ON public.replacement_data AS PERMISSIVE FOR INSERT TO public WITH CHECK (((farm_id = get_user_farm_id(auth.uid())) AND (get_user_role(auth.uid()) = ANY (ARRAY['admin'::text, 'controller'::text]))));
CREATE POLICY "Admin/Controller update replacement" ON public.replacement_data AS PERMISSIVE FOR UPDATE TO public USING (((farm_id = get_user_farm_id(auth.uid())) AND (get_user_role(auth.uid()) = ANY (ARRAY['admin'::text, 'controller'::text])))) WITH CHECK (((farm_id = get_user_farm_id(auth.uid())) AND (get_user_role(auth.uid()) = ANY (ARRAY['admin'::text, 'controller'::text]))));
CREATE POLICY "Users view same-farm replacement" ON public.replacement_data AS PERMISSIVE FOR SELECT TO public USING ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY "Users manage same-farm reservoirs" ON public.reservoirs AS PERMISSIVE FOR ALL TO public USING ((EXISTS ( SELECT 1
   FROM (pastures p
     JOIN retiros r ON ((p.retiro_id = r.id)))
  WHERE ((p.id = reservoirs.pasture_id) AND (r.farm_id = get_user_farm_id(auth.uid())) AND (get_user_role(auth.uid()) = ANY (ARRAY['admin'::text, 'foreman'::text]))))));
CREATE POLICY "Users view same-farm reservoirs" ON public.reservoirs AS PERMISSIVE FOR SELECT TO public USING ((EXISTS ( SELECT 1
   FROM (pastures p
     JOIN retiros r ON ((p.retiro_id = r.id)))
  WHERE ((p.id = reservoirs.pasture_id) AND (r.farm_id = get_user_farm_id(auth.uid()))))));
CREATE POLICY reservoirs_delete_same_farm ON public.reservoirs AS PERMISSIVE FOR DELETE TO authenticated USING ((EXISTS ( SELECT 1
   FROM (pastures p
     JOIN retiros r ON ((r.id = p.retiro_id)))
  WHERE ((p.id = reservoirs.pasture_id) AND (r.farm_id = ( SELECT pr.farm_id
           FROM profiles pr
          WHERE (pr.id = auth.uid())))))));
CREATE POLICY reservoirs_insert_same_farm ON public.reservoirs AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM (pastures p
     JOIN retiros r ON ((r.id = p.retiro_id)))
  WHERE ((p.id = reservoirs.pasture_id) AND (r.farm_id = ( SELECT pr.farm_id
           FROM profiles pr
          WHERE (pr.id = auth.uid())))))));
CREATE POLICY reservoirs_select_same_farm ON public.reservoirs AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM (pastures p
     JOIN retiros r ON ((r.id = p.retiro_id)))
  WHERE ((p.id = reservoirs.pasture_id) AND (r.farm_id = ( SELECT pr.farm_id
           FROM profiles pr
          WHERE (pr.id = auth.uid())))))));
CREATE POLICY reservoirs_update_same_farm ON public.reservoirs AS PERMISSIVE FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM (pastures p
     JOIN retiros r ON ((r.id = p.retiro_id)))
  WHERE ((p.id = reservoirs.pasture_id) AND (r.farm_id = ( SELECT pr.farm_id
           FROM profiles pr
          WHERE (pr.id = auth.uid()))))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM (pastures p
     JOIN retiros r ON ((r.id = p.retiro_id)))
  WHERE ((p.id = reservoirs.pasture_id) AND (r.farm_id = ( SELECT pr.farm_id
           FROM profiles pr
          WHERE (pr.id = auth.uid())))))));
CREATE POLICY "Admins manage same-farm vinculations" ON public.retiro_capatazes AS PERMISSIVE FOR ALL TO authenticated USING ((get_user_role(auth.uid()) = 'admin'::text)) WITH CHECK ((get_user_role(auth.uid()) = 'admin'::text));
CREATE POLICY "Capatazes view own vinculations" ON public.retiro_capatazes AS PERMISSIVE FOR SELECT TO authenticated USING ((profile_id = auth.uid()));
CREATE POLICY "Members view same-farm vinculations" ON public.retiro_capatazes AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM retiros r
  WHERE ((r.id = retiro_capatazes.retiro_id) AND (r.farm_id = get_user_farm_id(auth.uid()))))));
CREATE POLICY "Users manage same-farm retiros" ON public.retiros AS PERMISSIVE FOR ALL TO public USING ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY "Users view same-farm retiros" ON public.retiros AS PERMISSIVE FOR SELECT TO public USING ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY retiros_anon_select ON public.retiros AS PERMISSIVE FOR SELECT TO anon USING (true);
CREATE POLICY "Users insert same-farm batch ingredients" ON public.supplement_batch_ingredients AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((batch_id IN ( SELECT supplement_batches.id
   FROM supplement_batches
  WHERE (supplement_batches.farm_id = get_user_farm_id(auth.uid())))));
CREATE POLICY "Users view same-farm batch ingredients" ON public.supplement_batch_ingredients AS PERMISSIVE FOR SELECT TO authenticated USING ((batch_id IN ( SELECT supplement_batches.id
   FROM supplement_batches
  WHERE (supplement_batches.farm_id = get_user_farm_id(auth.uid())))));
CREATE POLICY "Admin delete batches" ON public.supplement_batches AS PERMISSIVE FOR DELETE TO authenticated USING (((farm_id = get_user_farm_id(auth.uid())) AND (get_user_role(auth.uid()) = 'admin'::text)));
CREATE POLICY "Users insert same-farm batches" ON public.supplement_batches AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY "Users view same-farm batches" ON public.supplement_batches AS PERMISSIVE FOR SELECT TO authenticated USING ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY "Users delete same-farm formulas" ON public.supplement_formulas AS PERMISSIVE FOR DELETE TO authenticated USING ((supplement_id IN ( SELECT supplements.id
   FROM supplements
  WHERE (supplements.farm_id = get_user_farm_id(auth.uid())))));
CREATE POLICY "Users insert same-farm formulas" ON public.supplement_formulas AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((supplement_id IN ( SELECT supplements.id
   FROM supplements
  WHERE (supplements.farm_id = get_user_farm_id(auth.uid())))));
CREATE POLICY "Users update same-farm formulas" ON public.supplement_formulas AS PERMISSIVE FOR UPDATE TO authenticated USING ((supplement_id IN ( SELECT supplements.id
   FROM supplements
  WHERE (supplements.farm_id = get_user_farm_id(auth.uid())))));
CREATE POLICY "Users view same-farm formulas" ON public.supplement_formulas AS PERMISSIVE FOR SELECT TO authenticated USING ((supplement_id IN ( SELECT supplements.id
   FROM supplements
  WHERE (supplements.farm_id = get_user_farm_id(auth.uid())))));
CREATE POLICY "Admin delete ingredients" ON public.supplement_ingredients AS PERMISSIVE FOR DELETE TO authenticated USING (((farm_id = get_user_farm_id(auth.uid())) AND (get_user_role(auth.uid()) = 'admin'::text)));
CREATE POLICY "Users insert same-farm ingredients" ON public.supplement_ingredients AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY "Users update same-farm ingredients" ON public.supplement_ingredients AS PERMISSIVE FOR UPDATE TO authenticated USING ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY "Users view same-farm ingredients" ON public.supplement_ingredients AS PERMISSIVE FOR SELECT TO authenticated USING ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY "Users manage same-farm supplements" ON public.supplements AS PERMISSIVE FOR ALL TO public USING ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY "Users view same-farm supplements" ON public.supplements AS PERMISSIVE FOR SELECT TO public USING ((farm_id = get_user_farm_id(auth.uid())));
CREATE POLICY supplements_anon_select ON public.supplements AS PERMISSIVE FOR SELECT TO anon USING (true);
CREATE POLICY "Users insert same-farm sync_logs" ON public.sync_logs AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((farm_id IN ( SELECT profiles.farm_id
   FROM profiles
  WHERE (profiles.id = auth.uid()))));
CREATE POLICY "Users view same-farm sync_logs" ON public.sync_logs AS PERMISSIVE FOR SELECT TO authenticated USING ((farm_id IN ( SELECT profiles.farm_id
   FROM profiles
  WHERE (profiles.id = auth.uid()))));
CREATE POLICY transferencias_anon_select ON public.transferencias AS PERMISSIVE FOR SELECT TO anon USING (true);
CREATE POLICY transferencias_delete_admin ON public.transferencias AS PERMISSIVE FOR DELETE TO authenticated USING (((farm_id = ( SELECT p.farm_id
   FROM profiles p
  WHERE (p.id = auth.uid()))) AND (( SELECT p.role
   FROM profiles p
  WHERE (p.id = auth.uid())) = 'admin'::text)));
CREATE POLICY transferencias_insert_policy ON public.transferencias AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((farm_id = ( SELECT profiles.farm_id
   FROM profiles
  WHERE (profiles.id = auth.uid()))));
CREATE POLICY transferencias_select_policy ON public.transferencias AS PERMISSIVE FOR SELECT TO authenticated USING (((farm_id = ( SELECT profiles.farm_id
   FROM profiles
  WHERE (profiles.id = auth.uid()))) AND ((( SELECT profiles.role
   FROM profiles
  WHERE (profiles.id = auth.uid())) = ANY (ARRAY['admin'::text, 'controller'::text])) OR (usuario_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM (pastures p
     JOIN retiro_capatazes rc ON ((rc.retiro_id = p.retiro_id)))
  WHERE ((p.id = transferencias.pasture_origem_id) AND (rc.profile_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM ((jsonb_array_elements(transferencias.destinos) d(value)
     JOIN pastures p ON ((p.id = ((d.value ->> 'pasture_destino_id'::text))::uuid)))
     JOIN retiro_capatazes rc ON ((rc.retiro_id = p.retiro_id)))
  WHERE (rc.profile_id = auth.uid()))) OR (EXISTS ( SELECT 1
   FROM retiro_capatazes rc
  WHERE ((rc.retiro_id = transferencias.retiro_destino_id) AND (rc.profile_id = auth.uid())))))));
CREATE POLICY transferencias_update_policy ON public.transferencias AS PERMISSIVE FOR UPDATE TO authenticated USING ((farm_id = ( SELECT profiles.farm_id
   FROM profiles
  WHERE (profiles.id = auth.uid())))) WITH CHECK ((farm_id = ( SELECT profiles.farm_id
   FROM profiles
  WHERE (profiles.id = auth.uid()))));
CREATE POLICY transferencias_aprovacoes_select ON public.transferencias_aprovacoes AS PERMISSIVE FOR SELECT TO authenticated USING (((capataz_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM retiro_capatazes rc
  WHERE ((rc.profile_id = auth.uid()) AND (rc.retiro_id = transferencias_aprovacoes.retiro_destino_id)))) OR (EXISTS ( SELECT 1
   FROM transferencias t
  WHERE ((t.id = transferencias_aprovacoes.transferencia_id) AND (t.usuario_id = auth.uid())))) OR (( SELECT p.role
   FROM profiles p
  WHERE (p.id = auth.uid())) = ANY (ARRAY['admin'::text, 'controller'::text]))));
CREATE POLICY transferencias_aprovacoes_update ON public.transferencias_aprovacoes AS PERMISSIVE FOR UPDATE TO authenticated USING (((capataz_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM retiro_capatazes rc
  WHERE ((rc.profile_id = auth.uid()) AND (rc.retiro_id = transferencias_aprovacoes.retiro_destino_id)))) OR (( SELECT p.role
   FROM profiles p
  WHERE (p.id = auth.uid())) = ANY (ARRAY['admin'::text, 'controller'::text])))) WITH CHECK (((capataz_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM retiro_capatazes rc
  WHERE ((rc.profile_id = auth.uid()) AND (rc.retiro_id = transferencias_aprovacoes.retiro_destino_id)))) OR (( SELECT p.role
   FROM profiles p
  WHERE (p.id = auth.uid())) = ANY (ARRAY['admin'::text, 'controller'::text]))));
