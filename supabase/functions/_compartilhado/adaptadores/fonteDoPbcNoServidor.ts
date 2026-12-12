import {
  avaliacaoDoPastoDoEvento,
  baseDoPbcDaRpc,
  type ConsultaDaJanelaDaLinhaDeBase,
  type FalhaDeConexao,
  type FonteDoPbc,
  type LeituraDosPastos,
  type LinhaDoLoteAtivo,
  type LinhaDoPastoDaTela,
  type NotaDoIndicadorDaTelaDeVisao,
  type Relogio,
} from '@central/aplicacao';
import { criarFuso, falha, paraDiaDaFazenda, sucesso, type Resultado } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { lerComplementosDoPbcNoServidor } from './complementosDoPbcNoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';
import { criarLeitorDePadroesSupabase } from './leitoresDoNucleoSupabase.ts';

const COLUNAS_DO_PASTO = `id, nome, retiro (nome), area_oficial_ha, area_calculada_ha, vale_a_calculada, geometria,
  pasto_parametro (pasto_id, aee_fracao, producao_potencial_kg_ms_ha, diferimento_kg_ms_ha,
    oferta_forragem_aguas, oferta_forragem_seca, justificativa, forrageira (codigo, nome)),
  cocho (count)`;
const COLUNAS_DO_LOTE = `id, nome, local_tipo, local_id,
  lote_composicao (cabecas, peso_medio_kg, peso_estimado, categoria_animal (codigo))`;
const LIMITE_DE_AVALIACOES = 200;
const LIMITE_DE_NOTAS = 50;
const LIMITE_DE_EVENTOS_DA_LINHA_DE_BASE = 2000;
const FALHA_NO_SERVIDOR = { codigo: 'falha_no_servidor' } as const;

function criarLeitorDoHoje(cliente: ClienteDoServidor, relogio: Relogio) {
  const lidos = new Map<string, string | null>();
  return async (fazendaId: string): Promise<string | null> => {
    const guardado = lidos.get(fazendaId);
    if (guardado !== undefined) return guardado;
    const lida = await cliente.from('fazenda').select('fuso').eq('id', fazendaId).maybeSingle();
    const fuso = lida.data === null ? undefined : criarFuso(lida.data.fuso);
    const hoje = fuso === undefined || !fuso.ok ? null : paraDiaDaFazenda(relogio.agora(), fuso.valor);
    lidos.set(fazendaId, hoje);
    return hoje;
  };
}

async function lerPadroes(cliente: ClienteDoServidor) {
  try {
    return await criarLeitorDePadroesSupabase(cliente).lerPadroesVigentes();
  } catch {
    return falha(FALHA_NO_SERVIDOR);
  }
}

function consultarPastagem(cliente: ClienteDoServidor, fazendaId: string) {
  return Promise.all([
    cliente.from('pasto').select(COLUNAS_DO_PASTO).eq('fazenda_id', fazendaId).eq('ativo', true).order('nome'),
    cliente.from('lote').select(COLUNAS_DO_LOTE).eq('fazenda_id', fazendaId).eq('situacao', 'ativo').order('nome'),
    cliente
      .from('evento')
      .select('dia_fato, payload')
      .eq('fazenda_id', fazendaId)
      .eq('tipo', 'avaliacao_pasto')
      .in('situacao', ['aceito', 'em_revisao'])
      .order('dia_fato', { ascending: false })
      .limit(LIMITE_DE_AVALIACOES),
    cliente.from('periodo_vedacao').select('pasto_id, fim').eq('fazenda_id', fazendaId).eq('ativo', true),
  ]);
}

async function lerPastagem(
  cliente: ClienteDoServidor,
  fazendaId: string,
  hojeIso: string,
): Promise<Resultado<LeituraDosPastos, FalhaDeConexao>> {
  const padroes = await lerPadroes(cliente);
  if (!padroes.ok) return falha(FALHA_NO_SERVIDOR);
  const [pastos, lotes, avaliacoes, vedacoes] = await consultarPastagem(cliente, fazendaId);
  if (pastos.error !== null) return falha(falhaDoSupabase(pastos.status));
  if (lotes.error !== null) return falha(falhaDoSupabase(lotes.status));
  if (avaliacoes.error !== null) return falha(falhaDoSupabase(avaliacoes.status));
  if (vedacoes.error !== null) return falha(falhaDoSupabase(vedacoes.status));
  const linhasDosPastos: ReadonlyArray<LinhaDoPastoDaTela> = pastos.data;
  const linhasDosLotes: ReadonlyArray<LinhaDoLoteAtivo> = lotes.data;
  return sucesso({
    hojeIso,
    padroes: padroes.valor,
    pastos: linhasDosPastos,
    lotes: linhasDosLotes,
    avaliacoes: avaliacoes.data.flatMap((linha) => {
      const avaliacao = avaliacaoDoPastoDoEvento(linha);
      return avaliacao === undefined ? [] : [avaliacao];
    }),
    vedacoes: vedacoes.data,
  });
}

function notaDaLinha(linha: {
  readonly id: string;
  readonly texto: string;
  readonly visibilidade: string;
  readonly autor_nome: string;
  readonly criado_em: string;
}): NotaDoIndicadorDaTelaDeVisao {
  const [ano = '', mes = '', dia = ''] = linha.criado_em.slice(0, 10).split('-');
  return {
    id: linha.id,
    visibilidade: linha.visibilidade === 'privada' ? 'privada' : 'publica',
    texto: linha.texto,
    autor: linha.autor_nome,
    data: `${dia}/${mes}/${ano}`,
  };
}

async function lerNotasEImplantacao(cliente: ClienteDoServidor, fazendaId: string) {
  const [notas, implantacao] = await Promise.all([
    cliente
      .from('nota_do_pbc')
      .select('id, texto, visibilidade, autor_nome, criado_em')
      .eq('fazenda_id', fazendaId)
      .order('criado_em', { ascending: false })
      .limit(LIMITE_DE_NOTAS),
    cliente.rpc('implantacao_da_fazenda', { p_fazenda_id: fazendaId }),
  ]);
  if (notas.error !== null) return falha(falhaDoSupabase(notas.status));
  if (implantacao.error !== null) return falha(falhaDoSupabase(implantacao.status));
  return sucesso({
    notas: notas.data.map(notaDaLinha),
    implantadaEm: typeof implantacao.data === 'string' ? implantacao.data : null,
  });
}

function consultarJanela(cliente: ClienteDoServidor, fazendaId: string): ConsultaDaJanelaDaLinhaDeBase {
  return async (inicio, fim) => {
    const resposta = await cliente
      .from('evento')
      .select('tipo, dia_fato, payload')
      .eq('fazenda_id', fazendaId)
      .in('tipo', ['pesagem', 'abate'])
      .in('situacao', ['aceito', 'em_revisao'])
      .gte('dia_fato', inicio)
      .lte('dia_fato', fim)
      .limit(LIMITE_DE_EVENTOS_DA_LINHA_DE_BASE);
    if (resposta.error !== null) return falha(falhaDoSupabase(resposta.status));
    return sucesso(resposta.data);
  };
}

export function criarFonteDoPbcNoServidor(cliente: ClienteDoServidor, relogio: Relogio): FonteDoPbc {
  const lerHoje = criarLeitorDoHoje(cliente, relogio);
  return {
    lerBase: async (fazendaId) => {
      const hojeIso = await lerHoje(fazendaId);
      if (hojeIso === null) return falha({ codigo: 'sem_acesso_ao_pbc' });
      const resposta = await cliente.rpc('pbc_da_fazenda', { p_fazenda_id: fazendaId });
      if (resposta.error !== null) return falha(falhaDoSupabase(resposta.status));
      if (resposta.data === null) return falha({ codigo: 'sem_acesso_ao_pbc' });
      const base = baseDoPbcDaRpc(resposta.data, hojeIso);
      return base === undefined ? falha(FALHA_NO_SERVIDOR) : sucesso(base);
    },
    lerPastagem: async (fazendaId) => {
      const hojeIso = await lerHoje(fazendaId);
      return hojeIso === null ? falha(FALHA_NO_SERVIDOR) : lerPastagem(cliente, fazendaId, hojeIso);
    },
    lerComplementos: async (pedido) => {
      const hojeIso = await lerHoje(pedido.fazendaId);
      if (hojeIso === null) return falha(FALHA_NO_SERVIDOR);
      return lerComplementosDoPbcNoServidor(cliente, { ...pedido, anoDoPlano: Number(hojeIso.slice(0, 4)) + 1 });
    },
    lerNotasEImplantacao: (fazendaId) => lerNotasEImplantacao(cliente, fazendaId),
    consultarJanelaDaLinhaDeBase: (fazendaId) => consultarJanela(cliente, fazendaId),
  };
}
