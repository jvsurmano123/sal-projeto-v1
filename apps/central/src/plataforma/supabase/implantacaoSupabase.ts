import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ImplantacaoDaFazenda } from '../../funcionalidades/consultor/tipos.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { implantacaoDaFazenda } from './implantacaoDoConsultor.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

type Falha = { readonly codigo: string };

async function versaoVigente(cliente: ClienteSupabase, tipo: 'categorias' | 'racas') {
  return cliente
    .from('padrao_versao_vigente')
    .select('id')
    .eq('tipo', tipo)
    .eq('estado', 'publicada')
    .order('numero', { ascending: false })
    .limit(1)
    .maybeSingle();
}

const SEM_VERSAO = '00000000-0000-0000-0000-000000000000';

async function racasVigentes(cliente: ClienteSupabase) {
  const versao = await versaoVigente(cliente, 'racas');
  if (versao.error !== null) return versao;
  return cliente
    .from('raca')
    .select('id, nome')
    .eq('padrao_versao_id', versao.data?.id ?? SEM_VERSAO)
    .order('ordem');
}

async function categoriasVigentes(cliente: ClienteSupabase) {
  const versao = await cliente
    .from('padrao_versao_vigente')
    .select('id')
    .eq('tipo', 'categorias')
    .eq('estado', 'publicada')
    .order('numero', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (versao.error !== null) return versao;
  return cliente
    .from('categoria_animal')
    .select('id, nome')
    .eq('padrao_versao_id', versao.data?.id ?? SEM_VERSAO)
    .eq('tecnica', false)
    .order('ordem');
}

function lerBase(cliente: ClienteSupabase, fazendaId: string) {
  return Promise.all([
    cliente.from('fazenda').select('id, nome, fuso').eq('id', fazendaId),
    cliente.from('retiro').select('id, nome').eq('fazenda_id', fazendaId).eq('ativo', true).order('nome'),
    cliente
      .from('pasto')
      .select('id, nome, retiro_id, area_oficial_ha, area_calculada_ha, vale_a_calculada')
      .eq('fazenda_id', fazendaId)
      .eq('ativo', true)
      .order('nome'),
    cliente
      .from('lote')
      .select('id, nome, local_id')
      .eq('fazenda_id', fazendaId)
      .eq('situacao', 'ativo')
      .order('codigo'),
    cliente
      .from('lote_composicao')
      .select('id, lote_id, categoria_id, cabecas, era, era_estimada, raca_id')
      .eq('fazenda_id', fazendaId)
      .order('cabecas', { ascending: false }),
    categoriasVigentes(cliente),
  ]);
}

function lerComplementos(cliente: ClienteSupabase, fazendaId: string) {
  return Promise.all([
    cliente.rpc('pessoas_da_fazenda', { p_fazenda_id: fazendaId }),
    racasVigentes(cliente),
    cliente
      .from('cocho')
      .select('id, nome, pasto_id, principal')
      .eq('fazenda_id', fazendaId)
      .eq('ativo', true)
      .order('nome'),
    cliente
      .from('convite')
      .select('nome, situacao, expira_em')
      .eq('fazenda_id', fazendaId)
      .eq('perfil', 'admin')
      .eq('situacao', 'pendente'),
    cliente.from('abertura_da_fazenda').select('aberta_em, aberta_por').eq('fazenda_id', fazendaId).maybeSingle(),
    cliente.from('insumo_fazenda').select('id, nome').eq('fazenda_id', fazendaId).eq('ativo', true).order('nome'),
    cliente.from('evento').select('payload').eq('fazenda_id', fazendaId).eq('tipo', 'estoque_ajuste'),
  ]);
}

export async function lerImplantacaoSupabase(
  cliente: ClienteSupabase,
  fazendaId: string,
  agora: string,
): Promise<Resultado<ImplantacaoDaFazenda, Falha>> {
  const [base, complementos] = await Promise.all([lerBase(cliente, fazendaId), lerComplementos(cliente, fazendaId)]);
  const falhou = [...base, ...complementos].find((resposta) => resposta.error !== null);
  if (falhou !== undefined) return falha(falhaDaConsulta(falhou.status));
  const fazenda = base[0].data?.[0];
  if (fazenda === undefined) return falha({ codigo: 'sem_permissao' });
  return sucesso(
    implantacaoDaFazenda({ fazenda, ...linhasDaBase(base), ...linhasDosComplementos(complementos), agora }),
  );
}

function linhasDaBase([, retiros, pastos, lotes, composicoes, categorias]: Awaited<ReturnType<typeof lerBase>>) {
  return {
    retiros: retiros.data ?? [],
    pastos: pastos.data ?? [],
    lotes: lotes.data ?? [],
    composicoes: composicoes.data ?? [],
    categorias: categorias.data ?? [],
  };
}

function linhasDosComplementos([pessoas, racas, cochos, convites, abertura, insumos, ajustes]: Awaited<
  ReturnType<typeof lerComplementos>
>) {
  return {
    racas: racas.data ?? [],
    cochos: cochos.data ?? [],
    pessoas: (pessoas.data ?? []).filter(({ papel }) => !papel.startsWith('consultor')),
    convitesDeAdmin: convites.data ?? [],
    abertura: abertura.data,
    insumos: insumos.data ?? [],
    ajustesDeEstoque: ajustes.data ?? [],
  };
}
