import type {
  DadosDaTela,
  DadosDoCalendarioSanitarioDaTelaDePlanos,
  ItemDoCalendarioDaTelaDePlanos,
  Leitura,
  Relogio,
} from '@central/aplicacao';
import { falha, paraDiaDaFazenda, sucesso, type Fuso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { calendarioSanitarioDoLido } from './calendarioSanitario.ts';
import { itensDaEntradaDoCalendario } from './entradaDoCalendario.ts';

const DIGITOS_DO_ANO = 4;
const COLUNAS_DO_DOCUMENTO =
  'id, revisao, documento_versao!documento_versao_documento_id_fk (numero, estado, vigente_desde, entrada)';
const FALHA_NO_SERVIDOR = { codigo: 'falha_no_servidor' } as const;

type Dependencias = {
  readonly cliente: ClienteSupabase;
  readonly relogio: Relogio;
  readonly lerFuso: (fazendaId: string) => Promise<Fuso>;
};

async function anoDoProximoPlano({ relogio, lerFuso }: Dependencias, fazendaId: string) {
  try {
    const hoje = paraDiaDaFazenda(relogio.agora(), await lerFuso(fazendaId));
    return Number(hoje.slice(0, DIGITOS_DO_ANO)) + 1;
  } catch {
    return undefined;
  }
}

function itemDaLinha(linha: {
  readonly categoria_id: string | null;
  readonly mes: number | null;
  readonly produto_id: string | null;
  readonly dose: number | null;
  readonly unidade_dose: string | null;
  readonly obrigatorio: boolean | null;
}) {
  return itensDaEntradaDoCalendario({
    itens: [
      {
        categoriaId: linha.categoria_id,
        mes: linha.mes,
        produtoId: linha.produto_id,
        dose: linha.dose,
        unidadeDose: linha.unidade_dose,
        obrigatorio: linha.obrigatorio,
      },
    ],
  })?.[0];
}

async function lerDoBanco(cliente: ClienteSupabase, fazendaId: string, ano: number) {
  return Promise.all([
    cliente
      .from('documento')
      .select(COLUNAS_DO_DOCUMENTO)
      .eq('fazenda_id', fazendaId)
      .eq('tipo', 'calendario_sanitario')
      .eq('ano', ano)
      .maybeSingle(),
    cliente
      .from('calendario_sanitario_item_vigente')
      .select('categoria_id, mes, produto_id, dose, unidade_dose, obrigatorio')
      .eq('fazenda_id', fazendaId)
      .eq('ano', ano),
    cliente
      .from('categoria_animal')
      .select('id, nome, ordem, padrao_versao!inner(estado)')
      .eq('tecnica', false)
      .eq('padrao_versao.estado', 'publicada')
      .order('ordem'),
    cliente
      .from('insumo_fazenda')
      .select('id, nome')
      .eq('fazenda_id', fazendaId)
      .eq('tipo', 'sanidade')
      .eq('ativo', true)
      .order('nome'),
  ]);
}

type Lido = Awaited<ReturnType<typeof lerDoBanco>>;

function itensPublicadosDas(linhas: Lido[1]['data']): readonly ItemDoCalendarioDaTelaDePlanos[] | undefined {
  const itens: ItemDoCalendarioDaTelaDePlanos[] = [];
  for (const linha of linhas ?? []) {
    const item = itemDaLinha(linha);
    if (item === undefined) return undefined;
    itens.push(item);
  }
  return itens;
}

function versoesDoDocumento(documento: Lido[0]['data']) {
  const versoes = documento?.documento_versao ?? [];
  const publicada = versoes.filter((versao) => versao.estado === 'publicada').sort((a, b) => b.numero - a.numero)[0];
  const rascunho = versoes.find((versao) => versao.estado !== 'publicada');
  return { publicada, itensDoRascunho: rascunho === undefined ? null : itensDaEntradaDoCalendario(rascunho.entrada) };
}

function calendarioDoBanco(ano: number, [documento, vigentes, categorias, produtos]: Lido) {
  const { publicada, itensDoRascunho } = versoesDoDocumento(documento.data);
  const itensPublicados = itensPublicadosDas(vigentes.data);
  if (itensDoRascunho === undefined || itensPublicados === undefined) return undefined;
  return calendarioSanitarioDoLido({
    ano,
    revisao: documento.data?.revisao ?? null,
    categorias: categorias.data ?? [],
    produtos: produtos.data ?? [],
    publicada:
      publicada === undefined
        ? null
        : { numero: publicada.numero, vigenteDesde: publicada.vigente_desde, itens: itensPublicados },
    rascunho: itensDoRascunho,
  });
}

export function criarLeitorDoCalendarioSanitario(dependencias: Dependencias) {
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDoCalendarioSanitarioDaTelaDePlanos>> => {
    const ano = await anoDoProximoPlano(dependencias, fazendaId);
    if (ano === undefined) return falha(FALHA_NO_SERVIDOR);
    const lido = await lerDoBanco(dependencias.cliente, fazendaId, ano);
    const comErro = lido.find((resposta) => resposta.error !== null);
    if (comErro !== undefined) return falha(falhaDaConsulta(comErro.status));
    const conteudo = calendarioDoBanco(ano, lido);
    return conteudo === undefined ? falha(FALHA_NO_SERVIDOR) : sucesso({ origem: 'real', conteudo });
  };
}
