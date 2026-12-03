import type { ErroDeLancarNoCampo, ItemDaFila } from '@central/aplicacao';
import { numero } from '../../componentes/formatos.ts';
import { retiroDoPasto, type LinhaDoLote, type LoteDoCampo, type PacoteDoCampo } from '@central/dominio';

export function lotesDoRetiro(
  foto: PacoteDoCampo,
  retiros: ReadonlyArray<string>,
  retiroId: string | null,
): ReadonlyArray<LoteDoCampo> {
  const permitidos = retiroId === null ? retiros : [retiroId];
  return foto.lotes.filter((lote) => lote.ativo && permitidos.includes(retiroDoPasto(foto, lote.pastoId) ?? ''));
}

export function nomeDaCategoria(foto: PacoteDoCampo, categoriaId: string): string {
  return foto.categorias.find(({ id }) => id === categoriaId)?.nome ?? 'Categoria';
}

export function nomeDaRaca(foto: PacoteDoCampo, linha: LinhaDoLote): string | null {
  const id = linha.racaId ?? linha.racaFazendaId;
  return id === null ? null : (foto.racas.find((raca) => raca.id === id)?.nome ?? null);
}

export function rotuloDaLinha(foto: PacoteDoCampo, linha: LinhaDoLote): string {
  const raca = nomeDaRaca(foto, linha);
  const base = nomeDaCategoria(foto, linha.categoriaId);
  return raca === null ? base : `${base} ${raca}`;
}

export function nomeDoPasto(foto: PacoteDoCampo, pastoId: string | null): string {
  return foto.pastos.find(({ id }) => id === pastoId)?.nome ?? 'sem pasto';
}

export function lerNumero(texto: string): number | null {
  const limpo = texto.trim().replace(',', '.');
  if (limpo === '') return null;
  const valor = Number(limpo);
  return Number.isFinite(valor) ? valor : null;
}

export function lerInteiro(texto: string): number | null {
  const valor = lerNumero(texto);
  return valor !== null && Number.isInteger(valor) ? valor : null;
}

export function vedacaoDoPasto(foto: PacoteDoCampo, pastoId: string, dia: string) {
  return foto.vedacoes.find((vedacao) => vedacao.pastoId === pastoId && vedacao.inicio <= dia && vedacao.fim >= dia);
}

const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

function nomeDaSemana(dia: string): string {
  return SEMANA[new Date(`${dia}T12:00:00Z`).getUTCDay()] ?? '';
}

export function diaEDiaDaSemana(dia: string): string {
  const [, mes = '', data = ''] = dia.split('-');
  return `${data}/${mes} · ${nomeDaSemana(dia)}`;
}

export function diaCompletoEDiaDaSemana(dia: string): string {
  const [ano = '', mes = '', data = ''] = dia.split('-');
  return `${data}/${mes}/${ano} · ${nomeDaSemana(dia)}`;
}

export function dataCurta(dia: string): string {
  const [, mes = '', data = ''] = dia.split('-');
  return `${data}/${mes}`;
}

const MENSAGENS: Readonly<Record<string, string>> = {
  sem_pacote_no_aparelho: 'O aparelho ainda não tem os dados da fazenda.',
  acao_fora_do_perfil: 'Seu perfil não pode fazer este lançamento.',
  retiro_fora_do_escopo: 'Este retiro não é seu.',
  sem_vinculo_com_a_fazenda: 'Você não tem vínculo com esta fazenda.',
  mes_fechado: 'O mês está fechado. Fale com o gerente.',
  cabecas_invalidas: 'Informe uma quantidade inteira maior que zero.',
  causa_nao_encontrada: 'Escolha a causa da morte.',
  descricao_obrigatoria: 'Esta causa pede uma descrição.',
  categoria_nao_encontrada: 'A categoria não existe mais.',
  sexo_nao_confere: 'A categoria de destino não confere com o sexo dos animais.',
  destino_invalido: 'O destino escolhido não vale para este lote.',
  nome_obrigatorio: 'Dê um nome ao lote novo.',
  pasto_nao_encontrado: 'O pasto não existe mais.',
  lote_nao_encontrado: 'O lote não está mais ativo.',
  linha_nao_encontrada: 'A linha da composição mudou. Volte e escolha de novo.',
  peso_invalido: 'O peso precisa ser maior que zero.',
  quantidade_invalida: 'Informe uma quantidade válida.',
  sem_itens: 'Informe ao menos uma linha.',
  dia_no_futuro: 'O dia do fato não pode ser no futuro.',
  raca_nao_encontrada: 'A raça não existe mais.',
};

export function mensagemDoErro(erro: ErroDeLancarNoCampo): string {
  const limite = 'limite' in erro && typeof erro.limite === 'number' ? erro.limite : null;
  if (erro.codigo === 'cabecas_acima_do_lote') {
    return limite === null ? 'Passa da quantidade que há no lote.' : `Passa do lote: só há ${String(limite)} cabeças.`;
  }
  return MENSAGENS[erro.codigo] ?? 'Não foi possível salvar. Confira os campos.';
}

const MESES_DO_ANO = 12;

export function eraDeIdade(hoje: string, meses: number): string {
  const total = Number(hoje.slice(0, 4)) * MESES_DO_ANO + (Number(hoje.slice(5, 7)) - 1) - meses;
  const ano = Math.floor(total / MESES_DO_ANO);
  const mes = (total % MESES_DO_ANO) + 1;
  return `${String(ano)}-${String(mes).padStart(2, '0')}-01`;
}

export type SeloDoLote = 'com_problema' | 'nao_enviado' | null;

export function seloDoLote(fila: ReadonlyArray<ItemDaFila>, loteId: string): SeloDoLote {
  const itens = fila.filter(({ lancamento }) => 'loteId' in lancamento.payload && lancamento.payload.loteId === loteId);
  if (itens.some(({ situacao }) => situacao === 'recusado' || situacao === 'rejeitado')) return 'com_problema';
  return itens.some(({ situacao }) => situacao === 'aguardando_envio') ? 'nao_enviado' : null;
}

export function pesoDoLote(lote: LoteDoCampo): { readonly medio: number; readonly dia: string } | 'parcial' | null {
  const pesadas = lote.composicao.filter(
    (linha) => linha.cabecas > 0 && linha.pesoMedioKg !== null && linha.pesoDia !== null,
  );
  const comCabecas = lote.composicao.filter(({ cabecas }) => cabecas > 0);
  if (pesadas.length === 0) return null;
  if (pesadas.length < comCabecas.length) return 'parcial';
  const cabecas = pesadas.reduce((soma, linha) => soma + linha.cabecas, 0);
  const total = pesadas.reduce((soma, linha) => soma + linha.cabecas * (linha.pesoMedioKg ?? 0), 0);
  const dia = pesadas.reduce(
    (menor, linha) => ((linha.pesoDia ?? menor) < menor ? (linha.pesoDia ?? menor) : menor),
    '9999-12-31',
  );
  return { medio: total / cabecas, dia };
}

export function textoOuNulo(texto: string): string | null {
  const limpo = texto.trim();
  return limpo === '' ? null : limpo;
}

export function racaNoPayload(foto: PacoteDoCampo, racaId: string) {
  const raca = foto.racas.find(({ id }) => id === racaId);
  return {
    racaId: raca !== undefined && !raca.daFazenda ? raca.id : null,
    racaFazendaId: raca?.daFazenda === true ? raca.id : null,
  };
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function mesEAno(dia: string): string {
  const [ano = '', mes = ''] = dia.split('-');
  return `${MESES[Number(mes) - 1] ?? ''}/${ano}`;
}

export function resumoDasMaes(foto: PacoteDoCampo, lote: LoteDoCampo | undefined): string | undefined {
  if (lote === undefined) return undefined;
  const aoPe = lote.composicao.filter((linha) => /ao pé/i.test(nomeDaCategoria(foto, linha.categoriaId)));
  const maes = lote.composicao.filter((linha) => !aoPe.includes(linha) && linha.sexo === 'femea');
  const soma = (linhas: ReadonlyArray<LinhaDoLote>) => linhas.reduce((total, linha) => total + linha.cabecas, 0);
  return `${numero(soma(maes))} vacas · ${numero(soma(aoPe))} bezerros ao pé`;
}

export function mesCurto(dia: string): string {
  return MESES[Number(dia.split('-')[1]) - 1] ?? '';
}
