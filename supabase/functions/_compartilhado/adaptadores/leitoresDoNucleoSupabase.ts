import type {
  FazendaDaLotacao,
  LeitorDePadroes,
  LeitorDePastagem,
  LeitorDeRebanho,
  MetasDaLotacao,
  PadroesVigentes,
} from '@central/aplicacao';
import {
  criarFracao,
  criarFuso,
  ErroInterno,
  sucesso,
  validarCurvaDeGanho,
  type CurvaDeGanhoDoGrupo,
  type Resultado,
} from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import {
  COLUNAS_DA_VEDACAO,
  COLUNAS_DO_PARAMETRO_DO_PASTO,
  COLUNAS_DO_PASTO,
  parametrosDoPastoDaLinha,
  pastosDasLinhas,
  vedacaoDaLinha,
} from './linhasDaPastagem.ts';
import { COLUNAS_DO_LOTE_ATIVO, loteAtivoDaLinha } from './linhasDoRebanho.ts';
import {
  ajusteDaFazendaDasLinhas,
  COLUNAS_DA_CATEGORIA,
  COLUNAS_DA_FORRAGEIRA,
  COLUNAS_DA_VERSAO_DO_PADRAO,
  COLUNAS_DO_AJUSTE_DA_FAZENDA,
  COLUNAS_DO_MANEJO,
  COLUNAS_DO_TAMANHO_MAXIMO,
  forrageirasDasLinhas,
  manejoDaLinha,
  tamanhoMaximoDasLinhas,
  uaDeReferenciaDasLinhas,
  versoesVigentesDasLinhas,
  type VersoesVigentesDosPadroes,
} from './linhasDosPadroes.ts';
import { converterTodas, lerResposta, type RespostaDaConsulta } from './respostaDaLeitura.ts';
import { COLUNAS_DA_CURVA, curvaDaLinha, type LinhaDaCurva } from './versaoDoPadraoDeManejo.ts';

const META_DE_PASTOS_DENTRO_DO_SUPORTE = 0.9;
const META_DE_LOTES_ADEQUADOS = 0.97;

function exigir<L, T>(
  resposta: RespostaDaConsulta<L>,
  converter: (linhas: L) => Resultado<T, unknown>,
  leitura: string,
): T {
  const lido = lerResposta(resposta, converter);
  if (!lido.ok) throw new ErroInterno(`falha ao ler ${leitura} no servidor: ${lido.erro.codigo}`);
  return lido.valor;
}

function curvasDasLinhas(linhas: ReadonlyArray<LinhaDaCurva>): Resultado<ReadonlyArray<CurvaDeGanhoDoGrupo>, unknown> {
  const ordenadas = [...linhas].sort((a, b) => a.ordem - b.ordem);
  return converterTodas(ordenadas, (linha) => {
    const informada = curvaDaLinha(linha);
    const curva = validarCurvaDeGanho(informada.curva);
    return curva.ok ? sucesso({ grupo: informada.grupo, curva: curva.valor }) : curva;
  });
}

function metasDaMetodologia(): MetasDaLotacao {
  const pastosDentroDoSuporte = criarFracao(META_DE_PASTOS_DENTRO_DO_SUPORTE);
  const lotesAdequados = criarFracao(META_DE_LOTES_ADEQUADOS);
  if (!pastosDentroDoSuporte.ok || !lotesAdequados.ok) throw new ErroInterno('metas da lotação fora da faixa');
  return { pastosDentroDoSuporte: pastosDentroDoSuporte.valor, lotesAdequados: lotesAdequados.valor };
}

function lerLinhasDosPadroes(cliente: ClienteDoServidor, versoes: VersoesVigentesDosPadroes) {
  const manejoId = versoes.parametros_manejo.id;
  return Promise.all([
    cliente.from('forrageira').select(COLUNAS_DA_FORRAGEIRA).eq('padrao_versao_id', versoes.forrageiras.id),
    cliente.from('parametro_manejo').select(COLUNAS_DO_MANEJO).eq('padrao_versao_id', manejoId).single(),
    cliente.from('tamanho_maximo_lote').select(COLUNAS_DO_TAMANHO_MAXIMO).eq('padrao_versao_id', manejoId),
    cliente.from('curva_ganho').select(COLUNAS_DA_CURVA).eq('padrao_versao_id', manejoId),
    cliente
      .from('categoria_animal')
      .select(COLUNAS_DA_CATEGORIA)
      .eq('padrao_versao_id', versoes.categorias.id)
      .eq('tecnica', false),
  ]);
}

async function lerPadroesVigentes(cliente: ClienteDoServidor): Promise<PadroesVigentes> {
  const versoes = exigir(
    await cliente.from('padrao_versao').select(COLUNAS_DA_VERSAO_DO_PADRAO).eq('estado', 'publicada'),
    versoesVigentesDasLinhas,
    'as versões vigentes dos padrões',
  );
  const [forrageiras, manejo, tamanho, curvas, categorias] = await lerLinhasDosPadroes(cliente, versoes);
  return {
    forrageiras: {
      versao: versoes.forrageiras.numero,
      parametros: exigir(forrageiras, forrageirasDasLinhas, 'forrageiras'),
    },
    parametrosDeManejo: {
      versao: versoes.parametros_manejo.numero,
      manejo: exigir(manejo, manejoDaLinha, 'os parâmetros de manejo'),
      tamanhoMaximoDeLote: exigir(tamanho, tamanhoMaximoDasLinhas, 'o tamanho máximo de lote'),
      metas: metasDaMetodologia(),
      curvasDeGanho: exigir(curvas, curvasDasLinhas, 'as curvas de ganho'),
    },
    categorias: {
      versao: versoes.categorias.numero,
      uaDeReferencia: exigir(categorias, uaDeReferenciaDasLinhas, 'a UA'),
    },
  };
}

export function criarLeitorDePadroesSupabase(cliente: ClienteDoServidor): LeitorDePadroes {
  return {
    lerPadroesVigentes: async () => sucesso(await lerPadroesVigentes(cliente)),
    lerAjusteDaFazenda: async (fazendaId) =>
      sucesso(
        exigir(
          await cliente
            .from('padrao_ajuste_fazenda')
            .select(COLUNAS_DO_AJUSTE_DA_FAZENDA)
            .eq('fazenda_id', fazendaId)
            .eq('padrao_tipo', 'parametros_manejo')
            .is('pasto_id', null)
            .eq('ativo', true)
            .order('chave'),
          ajusteDaFazendaDasLinhas,
          'o ajuste da fazenda',
        ),
      ),
  };
}

async function lerPastos(cliente: ClienteDoServidor, fazendaId: string) {
  return exigir(
    await cliente.from('pasto').select(COLUNAS_DO_PASTO).eq('fazenda_id', fazendaId).eq('ativo', true).order('nome'),
    pastosDasLinhas,
    'os pastos',
  );
}

export function criarLeitorDePastagemSupabase(cliente: ClienteDoServidor): LeitorDePastagem {
  return {
    lerPastos: async (fazendaId) => sucesso(await lerPastos(cliente, fazendaId)),
    lerParametrosDosPastos: async (fazendaId) =>
      sucesso(
        exigir(
          await cliente
            .from('pasto_parametro')
            .select(COLUNAS_DO_PARAMETRO_DO_PASTO)
            .eq('fazenda_id', fazendaId)
            .eq('ativo', true),
          (linhas) => converterTodas(linhas, parametrosDoPastoDaLinha),
          'os parâmetros dos pastos',
        ),
      ),
    lerVedacoes: async (fazendaId) =>
      sucesso(
        exigir(
          await cliente
            .from('periodo_vedacao')
            .select(COLUNAS_DA_VEDACAO)
            .eq('fazenda_id', fazendaId)
            .eq('ativo', true),
          (linhas) => converterTodas(linhas, vedacaoDaLinha),
          'as vedações',
        ),
      ),
  };
}

export function lerLotesAtivos(cliente: ClienteDoServidor, fazendaId: string) {
  return cliente
    .from('lote')
    .select(COLUNAS_DO_LOTE_ATIVO)
    .eq('fazenda_id', fazendaId)
    .eq('situacao', 'ativo')
    .order('nome');
}

export function criarLeitorDeRebanhoSupabase(cliente: ClienteDoServidor): LeitorDeRebanho {
  return {
    lerLotesAtivos: async (fazendaId) =>
      sucesso(
        exigir(
          await lerLotesAtivos(cliente, fazendaId),
          (linhas) => converterTodas(linhas, loteAtivoDaLinha),
          'os lotes ativos',
        ),
      ),
  };
}

export type LeitorDaFazenda = (fazendaId: string) => Promise<FazendaDaLotacao | undefined>;

export function criarLeitorDaFazendaSupabase(cliente: ClienteDoServidor): LeitorDaFazenda {
  return async (fazendaId) => {
    const lido = await cliente.from('fazenda').select('id, fuso').eq('id', fazendaId).maybeSingle();
    if (lido.error !== null) throw new ErroInterno(`falha ao ler a fazenda no servidor: ${lido.error.code}`);
    if (lido.data === null) return undefined;
    const fuso = criarFuso(lido.data.fuso);
    if (!fuso.ok) throw new ErroInterno('fazenda com fuso inválido');
    return { id: lido.data.id, fuso: fuso.valor };
  };
}

export async function exigirFazenda(lerFazenda: LeitorDaFazenda, fazendaId: string): Promise<FazendaDaLotacao> {
  const fazenda = await lerFazenda(fazendaId);
  if (fazenda === undefined) throw new ErroInterno('documento de fazenda que não existe');
  return fazenda;
}
