import type {
  DadosDaTabelaDePrecosDaTelaDeEstoque,
  DadosDaTela,
  Leitura,
  PrecoDoClienteDaTelaDeEstoque,
  Relogio,
} from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { falhaDaPrimeiraResposta } from './auxiliaresDoPbc.ts';
import { criarLeitorDoFuso } from './cadastroDaPastagem.ts';
import { lerHojeDaFazenda } from './leituraDoDia.ts';
import { precosDoConteudo } from './precosDoDocumento.ts';

const LIMITE_DE_IDADE_EM_MESES = 6;
const FORNECEDOR_DA_COMPRA = 'Compra registrada';

type LinhaDoPreco = {
  readonly insumo_fazenda_id: string;
  readonly quilos: number;
  readonly preco_kg: number | null;
  readonly preco_informado_em: string | null;
  readonly criado_em: string;
  readonly insumo_fazenda: { readonly nome: string } | null;
};

type PrecoLido = { readonly valeDesde: string; readonly preco: number; readonly fornecedor: string };
type Dependencias = { readonly cliente: ClienteSupabase; readonly relogio: Relogio };

function dataDe(linha: LinhaDoPreco): string {
  return (linha.preco_informado_em ?? linha.criado_em).slice(0, 10);
}

function agruparPrecos(linhas: ReadonlyArray<LinhaDoPreco>): PrecoDoClienteDaTelaDeEstoque[] {
  const porInsumo = new Map<string, LinhaDoPreco[]>();
  for (const linha of linhas) {
    if (linha.preco_kg === null) continue;
    porInsumo.set(linha.insumo_fazenda_id, [...(porInsumo.get(linha.insumo_fazenda_id) ?? []), linha]);
  }
  return [...porInsumo].flatMap(([id, doInsumo]) => {
    const ordenadas = [...doInsumo].sort((a, b) => dataDe(b).localeCompare(dataDe(a)));
    const atual = ordenadas[0];
    if (atual === undefined) return [];
    const historico: PrecoLido[] = ordenadas.map((linha) => ({
      valeDesde: dataDe(linha),
      preco: (linha.preco_kg ?? 0) * 1000,
      fornecedor: FORNECEDOR_DA_COMPRA,
    }));
    return [
      {
        id,
        insumo: atual.insumo_fazenda?.nome ?? 'insumo',
        unidade: 't',
        preco: (atual.preco_kg ?? 0) * 1000,
        tabelaMaxima: null,
        valeDesdeIso: dataDe(atual),
        fornecedor: FORNECEDOR_DA_COMPRA,
        historico,
      },
    ];
  });
}

export async function precosPublicados(cliente: ClienteSupabase, fazendaId: string) {
  const documento = await cliente
    .from('documento')
    .select('versao_publicada_id')
    .eq('fazenda_id', fazendaId)
    .eq('tipo', 'tabela_precos')
    .order('criado_em', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (documento.error !== null) return falha(falhaDaConsulta(documento.status));
  if (documento.data?.versao_publicada_id === null || documento.data?.versao_publicada_id === undefined) {
    return sucesso<ReadonlyArray<PrecoDoClienteDaTelaDeEstoque>>([]);
  }
  const versao = await cliente
    .from('documento_versao')
    .select('entrada')
    .eq('id', documento.data.versao_publicada_id)
    .maybeSingle();
  const falhaDasRespostas = falhaDaPrimeiraResposta([versao]);
  if (falhaDasRespostas !== undefined) return falha(falhaDasRespostas);
  return sucesso(precosDoConteudo(versao.data?.entrada));
}

export function criarLeitorDaTabelaDePrecos({ cliente, relogio }: Dependencias) {
  const lerFuso = criarLeitorDoFuso(cliente);
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDaTabelaDePrecosDaTelaDeEstoque>> => {
    const hojeIso = await lerHojeDaFazenda(relogio, lerFuso, fazendaId);
    if (hojeIso === null) return falha({ codigo: 'falha_no_servidor' });
    const [reais, precos, publicados] = await Promise.all([
      cliente.rpc('ve_valores_em_reais', { p_fazenda_id: fazendaId }),
      cliente
        .from('estoque_entrada_preco')
        .select('insumo_fazenda_id, quilos, preco_kg, preco_informado_em, criado_em, insumo_fazenda (nome)')
        .eq('fazenda_id', fazendaId),
      precosPublicados(cliente, fazendaId),
    ]);
    if (reais.error !== null) return falha(falhaDaConsulta(reais.status));
    if (!publicados.ok) return publicados;
    const doDocumento = publicados.valor;
    const linhas: ReadonlyArray<LinhaDoPreco> = precos.data ?? [];
    return sucesso({
      origem: 'real',
      conteudo: {
        podeVerReais: reais.data ? 'sim' : 'nao',
        hojeIso,
        limiteDeIdadeEmMeses: LIMITE_DE_IDADE_EM_MESES,
        precos: doDocumento.length > 0 ? [...doDocumento] : agruparPrecos(linhas),
      },
    });
  };
}
