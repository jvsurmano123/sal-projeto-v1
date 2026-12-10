import type {
  LeitorDoCadastroDaPastagem,
  RepositorioDeCadastroDoNucleo,
  RepositorioDePastos,
} from '@central/aplicacao';
import { areaVigenteEmHa, criarFracao, criarFuso, ErroInterno, falha, sucesso, type Fuso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { recusarEscrita } from './recusarEscrita.ts';

const PRODUCAO_EFETIVA_SEM_DESCONTO = 1;

function exigir<L>(resposta: { readonly data: L | null; readonly error: unknown }, oQue: string): L {
  if (resposta.error !== null || resposta.data === null) throw new ErroInterno(`falha ao ler ${oQue}`);
  return resposta.data;
}

async function fusoDoBanco(cliente: ClienteSupabase, fazendaId: string): Promise<Fuso | undefined> {
  const lida = await cliente.from('fazenda').select('fuso').eq('id', fazendaId).maybeSingle();
  if (lida.error !== null) throw new ErroInterno('falha ao ler o fuso da fazenda');
  if (lida.data === null) return undefined;
  const fuso = criarFuso(lida.data.fuso);
  if (!fuso.ok) throw new ErroInterno('fazenda com fuso inválido');
  return fuso.valor;
}

export function criarLeitorDoFuso(cliente: ClienteSupabase): (fazendaId: string) => Promise<Fuso> {
  const lidos = new Map<string, Fuso>();
  return async (fazendaId) => {
    const guardado = lidos.get(fazendaId);
    if (guardado !== undefined) return guardado;
    const fuso = await fusoDoBanco(cliente, fazendaId);
    if (fuso === undefined) throw new ErroInterno('fazenda fora do alcance do usuário');
    lidos.set(fazendaId, fuso);
    return fuso;
  };
}

async function lerForrageirasPublicadas(cliente: ClienteSupabase) {
  const versao = await cliente
    .from('padrao_versao')
    .select('id')
    .eq('tipo', 'forrageiras')
    .eq('estado', 'publicada')
    .order('numero', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (versao.error !== null) throw new ErroInterno('falha ao ler a versão das forrageiras');
  if (versao.data === null) return [];
  const linhas = exigir(
    await cliente.from('forrageira').select('codigo, nome').eq('padrao_versao_id', versao.data.id).order('ordem'),
    'as forrageiras',
  );
  return linhas.map(({ codigo, nome }) => ({ id: codigo, nome }));
}

async function lerCochosPorPasto(cliente: ClienteSupabase, fazendaId: string) {
  const linhas = exigir(
    await cliente.from('cocho').select('pasto_id').eq('fazenda_id', fazendaId).eq('ativo', true),
    'os cochos',
  );
  const contados = new Map<string, number>();
  for (const { pasto_id: pastoId } of linhas) contados.set(pastoId, (contados.get(pastoId) ?? 0) + 1);
  return [...contados].map(([pastoId, cochos]) => ({ pastoId, cochos }));
}

export function criarLeitorDoCadastroDaPastagemSupabase(cliente: ClienteSupabase): LeitorDoCadastroDaPastagem {
  return {
    lerFazenda: async (id) => {
      const fuso = await fusoDoBanco(cliente, id);
      return fuso === undefined ? undefined : { id, fuso };
    },
    lerRetiros: async (fazendaId) =>
      exigir(
        await cliente.from('retiro').select('id, nome').eq('fazenda_id', fazendaId).eq('ativo', true).order('nome'),
        'os retiros',
      ),
    lerForrageiras: () => lerForrageirasPublicadas(cliente),
    lerCochos: (fazendaId) => lerCochosPorPasto(cliente, fazendaId),
  };
}

export function criarCadastroSomenteLeitura(
  cliente: ClienteSupabase,
): RepositorioDeCadastroDoNucleo & RepositorioDePastos {
  return {
    lerPasto: async (fazendaId, pastoId) => {
      const lido = await cliente
        .from('pasto')
        .select('id, area_oficial_ha, area_calculada_ha, vale_a_calculada')
        .eq('fazenda_id', fazendaId)
        .eq('id', pastoId)
        .eq('ativo', true)
        .maybeSingle();
      if (lido.error !== null) return falha(falhaDaConsulta(lido.status));
      if (lido.data === null) return sucesso(null);
      const area = areaVigenteEmHa({
        areaOficialHa: lido.data.area_oficial_ha,
        areaCalculadaHa: lido.data.area_calculada_ha,
        valeACalculada: lido.data.vale_a_calculada,
      });
      const producao = criarFracao(PRODUCAO_EFETIVA_SEM_DESCONTO);
      if (area === null || !producao.ok) throw new ErroInterno('pasto gravado com área inválida');
      return sucesso({ id: pastoId, areaFormada: area, fracaoDeProducaoEfetiva: producao.valor });
    },
    lerLoteParaRevisar: recusarEscrita,
    guardarParametrosDoPasto: recusarEscrita,
    guardarVedacao: recusarEscrita,
    guardarCategoriaRevisada: recusarEscrita,
    guardarPasto: recusarEscrita,
    inativarPastos: recusarEscrita,
  };
}
