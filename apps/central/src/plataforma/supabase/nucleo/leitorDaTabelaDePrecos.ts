import type {
  DadosDaTela,
  DadosDaTabelaDePrecosDaTelaDeEstoque,
  Leitura,
  PrecoDoClienteDaTelaDeEstoque,
} from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { lerHojeDaFazenda } from './leituraDoDia.ts';
import { criarLeitorDoFuso } from './cadastroDaPastagem.ts';
import type { Relogio } from '@central/aplicacao';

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

function dataDe(linha: LinhaDoPreco): string {
  return (linha.preco_informado_em ?? linha.criado_em).slice(0, 10);
}

function agruparPrecos(linhas: ReadonlyArray<LinhaDoPreco>): PrecoDoClienteDaTelaDeEstoque[] {
  const porInsumo = new Map<string, LinhaDoPreco[]>();
  for (const linha of linhas) {
    if (linha.preco_kg === null) continue;
    const lista = porInsumo.get(linha.insumo_fazenda_id) ?? [];
    lista.push(linha);
    porInsumo.set(linha.insumo_fazenda_id, lista);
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

type Dependencias = { readonly cliente: ClienteSupabase; readonly relogio: Relogio };

export function criarLeitorDaTabelaDePrecos({ cliente, relogio }: Dependencias) {
  const lerFuso = criarLeitorDoFuso(cliente);
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDaTabelaDePrecosDaTelaDeEstoque>> => {
    const hojeIso = await lerHojeDaFazenda(relogio, lerFuso, fazendaId);
    if (hojeIso === null) return falha({ codigo: 'falha_no_servidor' });
    const [reais, precos] = await Promise.all([
      cliente.rpc('ve_valores_em_reais', { p_fazenda_id: fazendaId }),
      cliente
        .from('estoque_entrada_preco')
        .select('insumo_fazenda_id, quilos, preco_kg, preco_informado_em, criado_em, insumo_fazenda (nome)')
        .eq('fazenda_id', fazendaId),
    ]);
    if (reais.error !== null) return falha(falhaDaConsulta(reais.status));
    if (precos.error !== null) return falha(falhaDaConsulta(precos.status));
    const linhas: ReadonlyArray<LinhaDoPreco> = precos.data;
    return sucesso({
      origem: 'real',
      conteudo: {
        podeVerReais: reais.data ? 'sim' : 'nao',
        hojeIso,
        limiteDeIdadeEmMeses: LIMITE_DE_IDADE_EM_MESES,
        precos: agruparPrecos(linhas),
      },
    });
  };
}
