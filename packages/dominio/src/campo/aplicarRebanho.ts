import { sucesso, type Resultado } from '../compartilhado/resultado.ts';
import {
  acharLote,
  ehCabecas,
  encerrarSeVazio,
  idDerivado,
  juntarLinhas,
  recusar,
  tirarLinhas,
  trocarLote,
  type AplicacaoNoPacote,
  type ContextoDoFato,
} from './apoio.ts';
import type { ErroDoCampo, LinhaQueEntra, LinhaQueSai, PayloadsDoCampo } from './lancamento.ts';
import { destinoDaMudanca } from './mudancaDeCategoria.ts';
import type { LinhaDoLote, LoteDoCampo, PacoteDoCampo } from './pacoteDoCampo.ts';

const CATEGORIA_DO_BEZERRO = { macho: 'bezerro_mamando', femea: 'bezerra_mamando' } as const;
const FIM_DO_MES_NO_DIA = 7;
const PRIMEIRA_LINHA_COMPRADA = 2;

export function eraDoDia(dia: string): string {
  return `${dia.slice(0, FIM_DO_MES_NO_DIA)}-01`;
}

function racaExiste(pacote: PacoteDoCampo, racaId: string | null): boolean {
  return racaId === null || pacote.racas.some(({ id }) => id === racaId);
}

export function aplicarNascimento(
  pacote: PacoteDoCampo,
  payload: PayloadsDoCampo['nascimento'],
  contexto: ContextoDoFato,
): AplicacaoNoPacote {
  const lote = acharLote(pacote, payload.loteId);
  if (lote === undefined) return recusar('lote_nao_encontrado', 'loteId');
  if (payload.linhas.length === 0) return recusar('sem_itens', 'linhas');
  const novas: LinhaDoLote[] = [];
  for (const [posicao, linha] of payload.linhas.entries()) {
    const categoria = pacote.categorias.find(({ codigo }) => codigo === CATEGORIA_DO_BEZERRO[linha.sexo]);
    if (categoria === undefined) return recusar('categoria_nao_encontrada', 'sexo');
    if (!ehCabecas(linha.cabecas)) return recusar('cabecas_invalidas', 'cabecas');
    if (!racaExiste(pacote, linha.racaId) || !racaExiste(pacote, linha.racaFazendaId))
      return recusar('raca_nao_encontrada', 'racaId');
    novas.push({
      id: idDerivado(contexto.id, posicao + 1),
      categoriaId: categoria.id,
      sexo: linha.sexo,
      era: eraDoDia(contexto.dia),
      racaId: linha.racaId,
      racaFazendaId: linha.racaFazendaId,
      cabecas: linha.cabecas,
      pesoMedioKg: null,
      pesoDia: null,
      pesoEstimado: false,
    });
  }
  return sucesso(trocarLote(pacote, { ...lote, composicao: juntarLinhas(lote.composicao, novas) }));
}

export function aplicarMorte(pacote: PacoteDoCampo, payload: PayloadsDoCampo['morte']): AplicacaoNoPacote {
  const causa = pacote.causasDeMorte.find(({ id }) => id === payload.causaId);
  if (causa === undefined) return recusar('causa_nao_encontrada', 'causaId');
  if (causa.exigeDescricao && (payload.descricao ?? '').trim() === '')
    return recusar('descricao_obrigatoria', 'descricao');
  return tirarDoLote(pacote, payload.loteId, [{ composicaoId: payload.composicaoId, cabecas: payload.cabecas }]);
}

export function tirarDoLote(
  pacote: PacoteDoCampo,
  loteId: string,
  linhas: ReadonlyArray<LinhaQueSai>,
): AplicacaoNoPacote {
  const lote = acharLote(pacote, loteId);
  if (lote === undefined) return recusar('lote_nao_encontrado', 'loteId');
  const tirado = tirarLinhas(lote, linhas);
  return tirado.ok ? sucesso(trocarLote(pacote, encerrarSeVazio(tirado.valor))) : tirado;
}

function erroDaPesagem(
  linha: LinhaDoLote,
  { pesoMedioKg, animaisPesados }: { readonly pesoMedioKg: number; readonly animaisPesados: number },
) {
  if (!Number.isFinite(pesoMedioKg) || pesoMedioKg <= 0) return recusar('peso_invalido', 'pesoMedioKg');
  if (!ehCabecas(animaisPesados)) return recusar('cabecas_invalidas', 'animaisPesados');
  if (animaisPesados > linha.cabecas) return recusar('cabecas_acima_do_lote', 'animaisPesados', linha.cabecas);
  return undefined;
}

export function aplicarPesagem(
  pacote: PacoteDoCampo,
  payload: PayloadsDoCampo['pesagem'],
  { dia }: ContextoDoFato,
): AplicacaoNoPacote {
  const lote = acharLote(pacote, payload.loteId);
  if (lote === undefined) return recusar('lote_nao_encontrado', 'loteId');
  if (payload.linhas.length === 0) return recusar('sem_itens', 'linhas');
  let composicao = lote.composicao;
  for (const { composicaoId, pesoMedioKg, animaisPesados } of payload.linhas) {
    const linha = composicao.find(({ id }) => id === composicaoId);
    if (linha === undefined) return recusar('linha_nao_encontrada', 'composicaoId');
    const erro = erroDaPesagem(linha, { pesoMedioKg, animaisPesados });
    if (erro !== undefined) return erro;
    if (linha.pesoDia !== null && linha.pesoDia > dia) continue;
    composicao = composicao.map((atual) =>
      atual === linha ? { ...linha, pesoMedioKg, pesoDia: dia, pesoEstimado: false } : atual,
    );
  }
  return sucesso(trocarLote(pacote, { ...lote, composicao }));
}

type MudancaDeCategoria = {
  readonly loteId: string;
  readonly loteDestinoId: string | null;
  readonly novoNome?: string | null | undefined;
  readonly linhas: ReadonlyArray<LinhaQueSai & { readonly categoriaParaId: string }>;
};

function lotesDaMudanca(
  pacote: PacoteDoCampo,
  payload: MudancaDeCategoria,
): Resultado<{ readonly lote: LoteDoCampo; readonly destino: LoteDoCampo }, ErroDoCampo> {
  const lote = acharLote(pacote, payload.loteId);
  if (lote === undefined) return recusar('lote_nao_encontrado', 'loteId');
  const destino = acharLote(pacote, payload.loteDestinoId ?? payload.loteId);
  return destino === undefined ? recusar('destino_invalido', 'loteDestinoId') : sucesso({ lote, destino });
}

export function aplicarMudancaDeCategoria(
  pacote: PacoteDoCampo,
  payload: MudancaDeCategoria,
  contexto: ContextoDoFato,
): AplicacaoNoPacote {
  const achados = lotesDaMudanca(pacote, payload);
  if (!achados.ok) return achados;
  const { lote, destino } = achados.valor;
  const novoNome = (payload.novoNome ?? '').trim();
  const novas = linhasMudadas(pacote, { lote, linhas: payload.linhas }, contexto);
  if (!novas.ok) return novas;
  const tirado = tirarLinhas(lote, payload.linhas);
  if (!tirado.ok) return tirado;
  return destinoDaMudanca({
    pacote,
    lote,
    destino,
    tirado: tirado.valor,
    novas: novas.valor,
    novoNome,
    criarNovo: payload.loteDestinoId === null && novoNome !== '' ? 'sim' : 'nao',
    contexto,
  });
}

function linhasMudadas(
  pacote: PacoteDoCampo,
  { lote, linhas }: { readonly lote: LoteDoCampo; readonly linhas: MudancaDeCategoria['linhas'] },
  contexto: ContextoDoFato,
): Resultado<ReadonlyArray<LinhaDoLote>, ErroDoCampo> {
  const novas: LinhaDoLote[] = [];
  for (const [posicao, mudanca] of linhas.entries()) {
    const linha = lote.composicao.find(({ id }) => id === mudanca.composicaoId);
    const categoria = pacote.categorias.find(({ id }) => id === mudanca.categoriaParaId);
    if (linha === undefined) return recusar('linha_nao_encontrada', 'composicaoId');
    if (categoria === undefined) return recusar('categoria_nao_encontrada', 'categoriaParaId');
    if (categoria.sexo !== linha.sexo) return recusar('sexo_nao_confere', 'categoriaParaId');
    novas.push({
      ...linha,
      id: idDerivado(contexto.id, posicao + 1),
      categoriaId: categoria.id,
      cabecas: mudanca.cabecas,
    });
  }
  return sucesso(novas);
}

export function aplicarCompra(
  pacote: PacoteDoCampo,
  payload: PayloadsDoCampo['compra'],
  contexto: ContextoDoFato,
): AplicacaoNoPacote {
  if (!pacote.pastos.some(({ id }) => id === payload.pastoId)) return recusar('pasto_nao_encontrado', 'pastoId');
  if (payload.linhas.length === 0) return recusar('sem_itens', 'linhas');
  const erro = payload.linhas.map((linha) => erroDaLinhaComprada(pacote, linha)).find((achado) => achado !== undefined);
  if (erro !== undefined) return erro;
  const novas = payload.linhas.map((linha, posicao) => ({
    ...linha,
    id: idDerivado(contexto.id, posicao + PRIMEIRA_LINHA_COMPRADA),
    pesoDia: linha.pesoMedioKg === null ? null : contexto.dia,
    pesoEstimado: false,
  }));
  if (payload.loteId !== null) {
    const lote = acharLote(pacote, payload.loteId);
    if (lote === undefined) return recusar('lote_nao_encontrado', 'loteId');
    return sucesso(trocarLote(pacote, { ...lote, composicao: juntarLinhas(lote.composicao, novas) }));
  }
  const nome = (payload.novoNome ?? '').trim();
  if (nome === '') return recusar('nome_obrigatorio', 'novoNome');
  return sucesso({ ...pacote, lotes: [...pacote.lotes, loteComprado(payload.pastoId, nome, { contexto, novas })] });
}

function loteComprado(
  pastoId: string,
  nome: string,
  { contexto, novas }: { readonly contexto: ContextoDoFato; readonly novas: ReadonlyArray<LinhaDoLote> },
): LoteDoCampo {
  return {
    id: idDerivado(contexto.id, 1),
    codigo: null,
    nome,
    pastoId,
    ativo: true,
    composicao: juntarLinhas([], novas),
  };
}

function erroDaLinhaComprada(pacote: PacoteDoCampo, linha: LinhaQueEntra) {
  const categoria = pacote.categorias.find(({ id }) => id === linha.categoriaId);
  if (categoria === undefined) return recusar('categoria_nao_encontrada', 'categoriaId');
  if (categoria.sexo !== linha.sexo) return recusar('sexo_nao_confere', 'sexo');
  if (!ehCabecas(linha.cabecas)) return recusar('cabecas_invalidas', 'cabecas');
  if (linha.pesoMedioKg !== null && linha.pesoMedioKg <= 0) return recusar('peso_invalido', 'pesoMedioKg');
  if (!racaExiste(pacote, linha.racaId) || !racaExiste(pacote, linha.racaFazendaId))
    return recusar('raca_nao_encontrada', 'racaId');
  return undefined;
}

export function aplicarAbate(pacote: PacoteDoCampo, payload: PayloadsDoCampo['abate']): AplicacaoNoPacote {
  if (payload.pesoVivoKg <= 0) return recusar('peso_invalido', 'pesoVivoKg');
  if (payload.pesoCarcacaKg <= 0 || payload.pesoCarcacaKg >= payload.pesoVivoKg)
    return recusar('peso_invalido', 'pesoCarcacaKg', payload.pesoVivoKg);
  return tirarDoLote(pacote, payload.loteId, payload.linhas);
}

export function aplicarVenda(pacote: PacoteDoCampo, payload: PayloadsDoCampo['venda']): AplicacaoNoPacote {
  if (payload.pesoVivoKg !== null && payload.pesoVivoKg <= 0) return recusar('peso_invalido', 'pesoVivoKg');
  return tirarDoLote(pacote, payload.loteId, payload.linhas);
}
