import type { RepositorioDoPan } from '@central/aplicacao';
import { CATEGORIAS_DO_PAN, esquemaDaEntradaDoPan, type EntradaDoPan, type Json } from '@central/contratos';
import {
  criarCabecas,
  criarGramasPorCabecaDia,
  criarMesDoAno,
  criarPesoDoSaco,
  criarReaisPorKg,
  ErroInterno,
  falha,
  SEM_PESO_DO_SACO,
  SEM_PRECO,
  sucesso,
  type CelulaDoPan,
  type Resultado,
  type VersaoDoPan,
} from '@central/dominio';
import { ConflitoDeVersaoNoBanco } from '../errosDaGravacao.ts';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import {
  lerDocumentoDoNucleo,
  montarDocumento,
  temVersao,
  type ChaveDoDocumento,
} from './documentoDoNucleoSupabase.ts';
import { criarGravacaoDoDocumento } from './gravacaoDoDocumentoSupabase.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

type CategoriaDoPan = (typeof CATEGORIAS_DO_PAN)[number];

type CelulaDaEntrada = EntradaDoPan['celulas'][number];

export type LinhaDoRebanhoPlanejado = {
  readonly mes: number;
  readonly cabecas: number;
  readonly categoria_animal: { readonly codigo: string } | null;
};

export type LinhaDoItemDoPan = {
  readonly mes: number;
  readonly suplemento_id: string | null;
  readonly sem_suplementacao: boolean;
  readonly g_cab_dia: number | null;
  readonly categoria_animal: { readonly codigo: string } | null;
};

export type LinhaDoSuplementoDoPan = {
  readonly suplemento_id: string;
  readonly custo_kg: number | null;
  readonly peso_saco_kg: number | null;
};

export type LinhasDaVersaoDoPan = {
  readonly ano: number;
  readonly rebanho: ReadonlyArray<LinhaDoRebanhoPlanejado>;
  readonly itens: ReadonlyArray<LinhaDoItemDoPan>;
  readonly suplementos: ReadonlyArray<LinhaDoSuplementoDoPan>;
};

function valorOuErro<T>(resultado: Resultado<T, unknown>, oQue: string): T {
  if (!resultado.ok) throw new ErroInterno(`PAN gravado com ${oQue} fora da regra`);
  return resultado.valor;
}

function ehCategoriaDoPan(codigo: string): codigo is CategoriaDoPan {
  return CATEGORIAS_DO_PAN.some((categoria) => categoria === codigo);
}

function categoriaDaLinha(linha: { readonly categoria_animal: { readonly codigo: string } | null }): CategoriaDoPan {
  const codigo = linha.categoria_animal?.codigo ?? '';
  if (!ehCategoriaDoPan(codigo)) throw new ErroInterno(`PAN gravado com categoria desconhecida: ${codigo}`);
  return codigo;
}

function celulaDoItem(item: LinhaDoItemDoPan | undefined): CelulaDaEntrada['celula'] {
  if (item === undefined) return { tipo: 'vazia' };
  if (item.sem_suplementacao) return { tipo: 'sem_suplementacao' };
  if (item.suplemento_id === null || item.g_cab_dia === null) throw new ErroInterno('item do PAN sem suplemento');
  return { tipo: 'suplemento', suplemento: item.suplemento_id, consumo: item.g_cab_dia };
}

export function entradaDasLinhasDoPan(linhas: LinhasDaVersaoDoPan): EntradaDoPan {
  const itens = new Map(linhas.itens.map((item) => [`${categoriaDaLinha(item)}|${String(item.mes)}`, item]));
  return {
    ano: linhas.ano,
    celulas: linhas.rebanho.map((linha) => {
      const categoria = categoriaDaLinha(linha);
      return {
        categoria,
        mes: linha.mes,
        cabecas: linha.cabecas,
        celula: celulaDoItem(itens.get(`${categoria}|${String(linha.mes)}`)),
      };
    }),
    suplementos: linhas.suplementos.map((linha) => ({
      suplemento: linha.suplemento_id,
      pesoDoSaco: linha.peso_saco_kg,
      custoPorKg: linha.custo_kg,
    })),
  };
}

function celulaDaEntrada(celula: CelulaDaEntrada['celula']): CelulaDoPan {
  if (celula.tipo !== 'suplemento') return celula;
  const consumo = valorOuErro(criarGramasPorCabecaDia(celula.consumo), 'consumo');
  return { tipo: 'suplemento', suplemento: celula.suplemento, consumo };
}

export function versaoDoPanDaEntrada(entrada: EntradaDoPan): VersaoDoPan {
  return {
    ano: entrada.ano,
    celulas: entrada.celulas.map((celula) => ({
      categoria: celula.categoria,
      mes: valorOuErro(criarMesDoAno(celula.mes), 'mês'),
      cabecas: valorOuErro(criarCabecas(celula.cabecas), 'cabeças'),
      celula: celulaDaEntrada(celula.celula),
    })),
    suplementos: entrada.suplementos.map((suplemento) => ({
      suplemento: suplemento.suplemento,
      pesoDoSaco:
        suplemento.pesoDoSaco === null
          ? SEM_PESO_DO_SACO
          : valorOuErro(criarPesoDoSaco(suplemento.pesoDoSaco), 'peso do saco'),
      custoPorKg:
        suplemento.custoPorKg === null
          ? SEM_PRECO
          : valorOuErro(criarReaisPorKg(suplemento.custoPorKg), 'custo por kg'),
    })),
  };
}

export function entradaDaVersaoDoPan(versao: VersaoDoPan): EntradaDoPan {
  return {
    ano: versao.ano,
    celulas: versao.celulas.map(({ categoria, mes, cabecas, celula }) => ({
      categoria,
      mes,
      cabecas,
      celula:
        celula.tipo === 'suplemento'
          ? { tipo: 'suplemento', suplemento: celula.suplemento, consumo: celula.consumo }
          : { tipo: celula.tipo },
    })),
    suplementos: versao.suplementos.map(({ suplemento, pesoDoSaco, custoPorKg }) => ({
      suplemento,
      pesoDoSaco: typeof pesoDoSaco === 'number' ? pesoDoSaco : null,
      custoPorKg: typeof custoPorKg === 'number' ? custoPorKg : null,
    })),
  };
}

function conteudoParaOBanco(versao: VersaoDoPan): Json {
  const entrada = entradaDaVersaoDoPan(versao);
  return {
    celulas: entrada.celulas.map(({ categoria, mes, cabecas, celula }) => ({
      categoria,
      mes,
      cabecas,
      suplementoId: celula.tipo === 'suplemento' ? celula.suplemento : null,
      semSuplementacao: celula.tipo === 'sem_suplementacao',
      gramas: celula.tipo === 'suplemento' ? celula.consumo : null,
    })),
    suplementos: entrada.suplementos.map(({ suplemento, pesoDoSaco, custoPorKg }) => ({
      suplementoId: suplemento,
      custoKg: custoPorKg,
      pesoSacoKg: pesoDoSaco,
    })),
  };
}

function entradaDaLinha(entrada: unknown): EntradaDoPan {
  const lida = esquemaDaEntradaDoPan.safeParse(entrada);
  if (!lida.success) throw new ErroInterno('entrada do PAN gravada fora do formato');
  return lida.data;
}

export async function lerLinhasDaVersao(cliente: ClienteDoServidor, versaoId: string, ano: number) {
  const [rebanho, itens, suplementos] = await Promise.all([
    cliente
      .from('pan_rebanho_planejado')
      .select('mes, cabecas, categoria_animal (codigo)')
      .eq('documento_versao_id', versaoId),
    cliente
      .from('pan_item')
      .select('mes, suplemento_id, sem_suplementacao, g_cab_dia, categoria_animal (codigo)')
      .eq('documento_versao_id', versaoId),
    cliente.from('pan_suplemento').select('suplemento_id, custo_kg, peso_saco_kg').eq('documento_versao_id', versaoId),
  ]);
  if (rebanho.error !== null || itens.error !== null || suplementos.error !== null) {
    throw new ErroInterno('falha ao ler o conteúdo da versão publicada do PAN');
  }
  return entradaDasLinhasDoPan({ ano, rebanho: rebanho.data, itens: itens.data, suplementos: suplementos.data });
}

async function lerAnosComPan(cliente: ClienteDoServidor, fazendaId: string) {
  const lido = await cliente
    .from('documento')
    .select('ano')
    .eq('fazenda_id', fazendaId)
    .eq('tipo', 'pan')
    .not('ano', 'is', null)
    .order('ano');
  if (lido.error !== null) return falha(falhaDoSupabase(lido.status));
  return sucesso([...new Set(lido.data.flatMap(({ ano }) => (ano === null ? [] : [ano])))]);
}

const PARA_O_BANCO = { entrada: entradaDaVersaoDoPan, conteudo: conteudoParaOBanco };

export function criarRepositorioDoPanSupabase(cliente: ClienteDoServidor, autorId: string): RepositorioDoPan {
  const chaveDo = (fazendaId: string, ano: number): ChaveDoDocumento => ({ fazendaId, tipo: 'pan', ano });
  const gravar = criarGravacaoDoDocumento(cliente, autorId, PARA_O_BANCO);
  return {
    ler: async (fazendaId, ano) => {
      const lido = await lerDocumentoDoNucleo(cliente, chaveDo(fazendaId, ano));
      if (!temVersao(lido)) return sucesso(null);
      const documento = await montarDocumento(lido, {
        daVigente: async ({ cabecalho }) => versaoDoPanDaEntrada(await lerLinhasDaVersao(cliente, cabecalho.id, ano)),
        doRascunho: (entrada) => Promise.resolve(versaoDoPanDaEntrada(entradaDaLinha(entrada))),
      });
      return sucesso({ ...documento, revisao: lido.revisao });
    },
    lerAnosComPan: (fazendaId) => lerAnosComPan(cliente, fazendaId),
    salvar: async (fazendaId, ano, { documento, revisaoEsperada }) => {
      try {
        const revisao = await gravar(chaveDo(fazendaId, ano), documento, revisaoEsperada);
        return sucesso({ ...documento, revisao: revisao ?? revisaoEsperada + 1 });
      } catch (erro) {
        if (erro instanceof ConflitoDeVersaoNoBanco)
          return falha({ codigo: 'rascunho_desatualizado', revisaoEsperada });
        throw erro;
      }
    },
  };
}
