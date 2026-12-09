import type {
  ChaveDaVersaoParaEntrega,
  FazendaDaEntrega,
  LeitorDaVersaoParaEntrega,
  PublicacaoDaVersao,
} from '@central/aplicacao';
import { esquemaDaEntradaDoPlanejamentoForrageiro } from '@central/contratos';
import { calcularPan, criarDiaDaFazenda, criarFuso, ErroInterno, paraInstante } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { lotacaoDasLinhas, panDaVersao, planejamentoDasLinhas, type PastoComRetiro } from './linhasDaEntrega.ts';
import { lerLinhasDaVersao, versaoDoPanDaEntrada } from './repositorioDoPanSupabase.ts';

type ErroDaLeitura = { readonly code: string } | null;

type Consulta = PromiseLike<{ readonly data: unknown; readonly error: ErroDaLeitura }>;

async function exigirLeitura<C extends Consulta>(consulta: C, oQue: string): Promise<NonNullable<Awaited<C>['data']>> {
  const resposta: Awaited<C> = await consulta;
  const lido: Awaited<C>['data'] = resposta.data;
  if (resposta.error !== null || lido === null || lido === undefined) {
    throw new ErroInterno(`falha ao ler ${oQue} para a entrega: ${resposta.error?.code ?? 'sem linhas'}`);
  }
  return lido;
}

type LinhaDaVersao = {
  readonly id: string;
  readonly numero: number;
  readonly estado: string;
  readonly vigente_desde: string | null;
  readonly publicado_em: string | null;
  readonly publicado_por: string | null;
  readonly entrada: unknown;
};

async function lerLinhaDaVersao(cliente: ClienteDoServidor, chave: ChaveDaVersaoParaEntrega) {
  const consulta = cliente.from('documento').select('id').eq('fazenda_id', chave.fazendaId).eq('tipo', chave.tipo);
  const doAno = chave.ano === null ? consulta : consulta.eq('ano', chave.ano);
  const documento = await doAno.order('criado_em', { ascending: false }).order('id').limit(1).maybeSingle();
  if (documento.error !== null) throw new ErroInterno(`falha ao ler o documento: ${documento.error.code}`);
  if (documento.data === null) return undefined;
  const versao = await cliente
    .from('documento_versao')
    .select('id, numero, estado, vigente_desde, publicado_em, publicado_por, entrada')
    .eq('documento_id', documento.data.id)
    .eq('numero', chave.numero)
    .maybeSingle();
  if (versao.error !== null) throw new ErroInterno(`falha ao ler a versão: ${versao.error.code}`);
  return versao.data ?? undefined;
}

async function lerFazendaDaEntrega(cliente: ClienteDoServidor, fazendaId: string): Promise<FazendaDaEntrega> {
  const fazenda = await exigirLeitura(
    cliente
      .from('fazenda')
      .select('nome, municipio, uf, fuso, cliente!fazenda_cliente_id_fk (nome)')
      .eq('id', fazendaId)
      .single(),
    'a fazenda',
  );
  const fuso = criarFuso(fazenda.fuso);
  if (!fuso.ok) throw new ErroInterno('fazenda com fuso inválido');
  const { nome, municipio, uf, cliente: dono } = fazenda;
  return { nome, cliente: dono.nome, municipio, uf, fuso: fuso.valor };
}

async function lerPublicacao(cliente: ClienteDoServidor, linha: LinhaDaVersao): Promise<PublicacaoDaVersao | null> {
  if (linha.estado !== 'publicada' || linha.publicado_por === null || linha.publicado_em === null) return null;
  const vigenteDesde = criarDiaDaFazenda(linha.vigente_desde ?? '');
  if (!vigenteDesde.ok) throw new ErroInterno('versão publicada sem vigência');
  const autor = await exigirLeitura(
    cliente.from('usuario').select('nome').eq('id', linha.publicado_por).single(),
    'quem publicou',
  );
  const publicadaEm = paraInstante(Date.parse(linha.publicado_em));
  return { vigenteDesde: vigenteDesde.valor, publicadaEm, publicadaPor: autor.nome };
}

async function lerPastos(cliente: ClienteDoServidor, ids: ReadonlyArray<string>) {
  const pastos = await exigirLeitura(
    cliente
      .from('pasto')
      .select('id, nome, retiro!pasto_retiro_id_fk (nome)')
      .in('id', [...ids]),
    'os pastos',
  );
  return new Map<string, PastoComRetiro>(pastos.map(({ id, nome, retiro }) => [id, { nome, retiro: retiro.nome }]));
}

async function lerLotacao(cliente: ClienteDoServidor, versaoId: string) {
  const [resultados, recomendacoes] = await Promise.all([
    exigirLeitura(
      cliente.from('carga_suporte_resultado').select('*').eq('documento_versao_id', versaoId),
      'o resultado da lotação',
    ),
    exigirLeitura(
      cliente.from('carga_suporte_recomendacao').select('pasto_id, texto').eq('documento_versao_id', versaoId),
      'as recomendações',
    ),
  ]);
  const ids = resultados.flatMap(({ pasto_id }) => (pasto_id === null ? [] : [pasto_id]));
  return lotacaoDasLinhas({ resultados, recomendacoes, pastos: await lerPastos(cliente, ids) });
}

async function lerNomes(cliente: ClienteDoServidor, tabela: 'lote' | 'curva_ganho' | 'suplemento', ids: string[]) {
  const linhas = await exigirLeitura(cliente.from(tabela).select('id, nome').in('id', ids), `os nomes de ${tabela}`);
  return new Map(linhas.map(({ id, nome }) => [id, nome]));
}

async function lerPlanejamento(cliente: ClienteDoServidor, versao: LinhaDaVersao, ano: number) {
  const entrada = esquemaDaEntradaDoPlanejamentoForrageiro.safeParse(versao.entrada);
  if (!entrada.success) throw new ErroInterno('entrada do planejamento publicada fora do formato');
  const [resultados, lotes] = await Promise.all([
    exigirLeitura(
      cliente.from('planejamento_alimentar_resultado').select('*').eq('documento_versao_id', versao.id),
      'o resultado do planejamento',
    ),
    exigirLeitura(
      cliente
        .from('planejamento_alimentar_lote')
        .select('lote_id, curva_ganho_id, peso_saida_kg')
        .eq('documento_versao_id', versao.id),
      'os lotes do planejamento',
    ),
  ]);
  const curvas = lotes.flatMap(({ curva_ganho_id }) => (curva_ganho_id === null ? [] : [curva_ganho_id]));
  const [nomesDosLotes, nomesDasCurvas] = await Promise.all([
    lerNomes(
      cliente,
      'lote',
      lotes.map(({ lote_id }) => lote_id),
    ),
    lerNomes(cliente, 'curva_ganho', curvas),
  ]);
  const nomes = { lotes: nomesDosLotes, curvas: nomesDasCurvas };
  return planejamentoDasLinhas({ ano, resultados, lotes, nomes, recomendacao: entrada.data.recomendacao });
}

async function lerCategorias(cliente: ClienteDoServidor, codigos: ReadonlyArray<string>) {
  const linhas = await exigirLeitura(
    cliente
      .from('categoria_animal_vigente')
      .select('codigo, nome, ordem')
      .in('codigo', [...codigos])
      .order('ordem'),
    'as categorias',
  );
  return linhas.filter(({ codigo }, indice) => linhas.findIndex((linha) => linha.codigo === codigo) === indice);
}

async function lerPan(cliente: ClienteDoServidor, versaoId: string, ano: number) {
  const versao = versaoDoPanDaEntrada(await lerLinhasDaVersao(cliente, versaoId, ano));
  const calculo = calcularPan(versao);
  if (!calculo.ok) throw new ErroInterno(`PAN publicado que não calcula: ${calculo.erro.codigo}`);
  const suplementos = versao.suplementos.map(({ suplemento }) => suplemento);
  return panDaVersao(versao, calculo.valor, {
    suplementos: await lerNomes(cliente, 'suplemento', suplementos),
    categorias: await lerCategorias(cliente, [...new Set(versao.celulas.map(({ categoria }) => categoria))]),
  });
}

function lerConteudo(cliente: ClienteDoServidor, chave: ChaveDaVersaoParaEntrega, versao: LinhaDaVersao) {
  const exigirAno = () => {
    if (chave.ano === null) throw new ErroInterno(`${chave.tipo} sem ano`);
    return chave.ano;
  };
  switch (chave.tipo) {
    case 'carga_suporte':
      return lerLotacao(cliente, versao.id);
    case 'planejamento_alimentar':
      return lerPlanejamento(cliente, versao, exigirAno());
    case 'pan':
      return lerPan(cliente, versao.id, exigirAno());
  }
}

export function criarLeitorDaVersaoParaEntregaSupabase(cliente: ClienteDoServidor): LeitorDaVersaoParaEntrega {
  return {
    lerVersao: async (chave) => {
      const versao = await lerLinhaDaVersao(cliente, chave);
      if (versao === undefined) return undefined;
      const publicacao = await lerPublicacao(cliente, versao);
      if (publicacao === null) return { situacao: 'nao_publicada' };
      const [fazenda, conteudo] = await Promise.all([
        lerFazendaDaEntrega(cliente, chave.fazendaId),
        lerConteudo(cliente, chave, versao),
      ]);
      return { situacao: 'publicada', versao: { id: versao.id, numero: versao.numero, fazenda, publicacao, conteudo } };
    },
  };
}
