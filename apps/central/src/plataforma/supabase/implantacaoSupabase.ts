import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ImplantacaoDaFazenda } from '../../funcionalidades/consultor/tipos.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { implantacaoDaFazenda } from './implantacaoDoConsultor.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';

type Falha = { readonly codigo: string };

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
    .eq('padrao_versao_id', versao.data?.id ?? '00000000-0000-0000-0000-000000000000')
    .eq('tecnica', false)
    .order('ordem');
}

export async function lerImplantacaoSupabase(
  cliente: ClienteSupabase,
  fazendaId: string,
): Promise<Resultado<ImplantacaoDaFazenda, Falha>> {
  const respostas = await Promise.all([
    cliente.from('fazenda').select('id, nome').eq('id', fazendaId),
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
    cliente.from('lote_composicao').select('lote_id, categoria_id, cabecas').eq('fazenda_id', fazendaId),
    categoriasVigentes(cliente),
    cliente.rpc('pessoas_da_fazenda', { p_fazenda_id: fazendaId }),
  ]);
  const falhou = respostas.find((resposta) => resposta.error !== null);
  if (falhou !== undefined) return falha(falhaDaConsulta(falhou.status));
  const [fazendas, retiros, pastos, lotes, composicoes, categorias, pessoas] = respostas;
  const fazenda = fazendas.data?.[0];
  if (fazenda === undefined) return falha({ codigo: 'sem_permissao' });
  return sucesso(
    implantacaoDaFazenda({
      fazenda,
      retiros: retiros.data ?? [],
      pastos: pastos.data ?? [],
      lotes: lotes.data ?? [],
      composicoes: composicoes.data ?? [],
      categorias: categorias.data ?? [],
      pessoas: (pessoas.data ?? []).filter(({ papel }) => !papel.startsWith('consultor')),
    }),
  );
}
