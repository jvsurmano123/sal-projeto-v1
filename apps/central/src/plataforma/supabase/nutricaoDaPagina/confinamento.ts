import type { DadosDoConfinamentoDaTelaDeNutricao, FalhaDeConexao, Relogio } from '@central/aplicacao';
import { contarDiasEntre, criarDiaDaFazenda, sucesso, type Resultado } from '@central/dominio';
import { diaDeHoje } from '../leitorDaRegiaoSupabase.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { formatarDia } from './datas.ts';

type LinhaDoGiro = {
  readonly id: string;
  readonly currais: string;
  readonly entrada: string;
  readonly saida: string | null;
  readonly cabecas: number;
  readonly peso_entrada_kg: number;
  readonly peso_saida_kg: number | null;
  readonly nutricao_cab_dia: number;
  readonly operacional_cab_dia: number;
  readonly preco_arroba_venda: number | null;
  readonly situacao: string;
  readonly lote: { readonly codigo: string; readonly nome: string } | null;
  readonly retiro: { readonly nome: string } | null;
};

function diasEntre(entrada: string, saida: string | null, hoje: string): number {
  const inicio = criarDiaDaFazenda(entrada);
  const fim = criarDiaDaFazenda(saida ?? hoje);
  return inicio.ok && fim.ok ? Math.max(1, contarDiasEntre(inicio.valor, fim.valor)) : 1;
}

function giroDaLinha(linha: LinhaDoGiro, hoje: string): DadosDoConfinamentoDaTelaDeNutricao['giros'][number] {
  const dias = diasEntre(linha.entrada, linha.saida, hoje);
  const gmd = linha.peso_saida_kg === null ? null : (linha.peso_saida_kg - linha.peso_entrada_kg) / dias;
  return {
    id: linha.id,
    lote: linha.lote === null ? 'Sem lote' : `${linha.lote.codigo} · ${linha.lote.nome}`,
    retiro: linha.retiro?.nome ?? '—',
    ano: linha.entrada.slice(0, 4),
    currais: linha.currais,
    entrada: formatarDia(linha.entrada),
    saida: linha.saida === null ? 'em andamento' : formatarDia(linha.saida),
    cabecas: linha.cabecas,
    pesoEntradaKg: Math.round(linha.peso_entrada_kg),
    pesoSaidaKg: linha.peso_saida_kg === null ? null : Math.round(linha.peso_saida_kg),
    gmdKg: gmd === null ? 0 : Math.round(gmd * 100) / 100,
    gdcKg: null,
    rendimentoPct: null,
    conversao: null,
    eficienciaPct: null,
    dias,
    nutricaoCabDia: linha.nutricao_cab_dia,
    operacionalCabDia: linha.operacional_cab_dia,
    precoArrobaVenda: linha.preco_arroba_venda,
    custoArroba: null,
    lucroCabeca: null,
    situacao: linha.situacao === 'finalizado' ? 'finalizado' : 'em-andamento',
  };
}

export async function lerConfinamentoDaPagina(
  cliente: ClienteSupabase,
  fazendaId: string,
  relogio: Relogio,
): Promise<Resultado<DadosDoConfinamentoDaTelaDeNutricao, FalhaDeConexao>> {
  const [resposta, lotes, retiros] = await Promise.all([
    cliente
      .from('confinamento_giro')
      .select(
        'id, currais, entrada, saida, cabecas, peso_entrada_kg, peso_saida_kg, nutricao_cab_dia, operacional_cab_dia, preco_arroba_venda, situacao, lote (codigo, nome), retiro (nome)',
      )
      .eq('fazenda_id', fazendaId)
      .order('entrada', { ascending: false }),
    cliente.from('lote').select('id, codigo, nome').eq('fazenda_id', fazendaId).eq('situacao', 'ativo').order('codigo'),
    cliente.from('retiro').select('id, nome').eq('fazenda_id', fazendaId).eq('ativo', true).order('nome'),
  ]);
  if (resposta.error !== null) return { ok: false, erro: falhaDaConsulta(resposta.status) };
  if (lotes.error !== null) return { ok: false, erro: falhaDaConsulta(lotes.status) };
  if (retiros.error !== null) return { ok: false, erro: falhaDaConsulta(retiros.status) };
  const hoje = diaDeHoje(relogio);
  const giros = resposta.data.map((linha) => giroDaLinha(linha, hoje));
  const comPreco = resposta.data.filter((linha) => linha.preco_arroba_venda !== null);
  const ultimoPreco = comPreco[0]?.preco_arroba_venda ?? 0;
  return sucesso({
    podeVerReais: comPreco.length > 0 ? 'sim' : 'nao',
    retiros: [...new Set(giros.map((giro) => giro.retiro))].filter((retiro) => retiro !== '—'),
    retirosDaFazenda: retiros.data,
    lotes: lotes.data.map((lote) => ({ id: lote.id, nome: `${lote.codigo} · ${lote.nome}` })),
    anos: [...new Set(giros.map((giro) => giro.ano))].sort((a, b) => b.localeCompare(a)),
    precoDaArrobaDeVenda: ultimoPreco,
    giros,
  });
}
