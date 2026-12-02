import type { ForrageiraDoCatalogo, LoteNoAppAtual, PastoNoAppAtual, SexoNoAppAtual } from '@central/aplicacao';
import type { CategoriaAnimal, DiaDaFazenda } from '@central/dominio';

export type CategoriaNaTela = {
  readonly categoria: CategoriaAnimal;
  readonly rotulo: string;
  readonly sexo: SexoNoAppAtual;
};

export const CATEGORIAS_NA_TELA: ReadonlyArray<CategoriaNaTela> = [
  { categoria: 'bezerro_mamando', rotulo: 'Bezerro mamando', sexo: 'macho' },
  { categoria: 'bezerro_desmamado', rotulo: 'Bezerro desmamado', sexo: 'macho' },
  { categoria: 'garrote', rotulo: 'Garrote', sexo: 'macho' },
  { categoria: 'tourinho', rotulo: 'Tourinho', sexo: 'macho' },
  { categoria: 'boi_magro', rotulo: 'Boi magro', sexo: 'macho' },
  { categoria: 'boi_terminacao', rotulo: 'Boi de terminação', sexo: 'macho' },
  { categoria: 'touro', rotulo: 'Touro', sexo: 'macho' },
  { categoria: 'touro_descarte', rotulo: 'Touro de descarte', sexo: 'macho' },
  { categoria: 'rufiao', rotulo: 'Rufião', sexo: 'macho' },
  { categoria: 'bezerra_mamando', rotulo: 'Bezerra mamando', sexo: 'femea' },
  { categoria: 'bezerra_desmamada', rotulo: 'Bezerra desmamada', sexo: 'femea' },
  { categoria: 'novilha', rotulo: 'Novilha', sexo: 'femea' },
  { categoria: 'novilha_erada', rotulo: 'Novilha erada', sexo: 'femea' },
  { categoria: 'vaca_solteira', rotulo: 'Vaca solteira', sexo: 'femea' },
  { categoria: 'vaca_prenhe', rotulo: 'Vaca prenhe', sexo: 'femea' },
  { categoria: 'vaca_com_cria', rotulo: 'Vaca com cria', sexo: 'femea' },
  { categoria: 'primipara', rotulo: 'Primípara', sexo: 'femea' },
  { categoria: 'vaca_descarte', rotulo: 'Vaca de descarte', sexo: 'femea' },
];

export const ROTULO_DO_SEXO: Readonly<Record<SexoNoAppAtual, string>> = { macho: 'Macho', femea: 'Fêmea' };

export function categoriaNaTela(categoria: CategoriaAnimal): CategoriaNaTela | undefined {
  return CATEGORIAS_NA_TELA.find((candidata) => candidata.categoria === categoria);
}

const NUMERO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const PORCENTO = 100;

export function formatarNumero(valor: number) {
  return NUMERO.format(valor);
}

export function plural(quantidade: number, singular: string, varios: string) {
  return `${formatarNumero(quantidade)} ${quantidade === 1 ? singular : varios}`;
}

export function detalheDoLote(lote: LoteNoAppAtual) {
  return [
    `${formatarNumero(lote.cabecas)} cab`,
    lote.pesoMedioEmKg === undefined ? 'sem peso' : `${formatarNumero(lote.pesoMedioEmKg)} kg`,
    lote.sexo === undefined ? 'sexo em branco' : ROTULO_DO_SEXO[lote.sexo].toLowerCase(),
    lote.pastoNome,
    lote.suplementoNome,
  ]
    .filter((parte): parte is string => parte !== undefined)
    .join(' · ');
}

export function nomeDoPastoNoAppAtual(pasto: PastoNoAppAtual) {
  return pasto.capim === undefined ? `${pasto.nome} · capim em branco` : `${pasto.nome} · capim "${pasto.capim}"`;
}

export function detalheDoPasto(pasto: PastoNoAppAtual) {
  const aee =
    pasto.fracaoDaAreaEfetiva === undefined
      ? 'AEE em branco'
      : `AEE ${formatarNumero(Math.round(pasto.fracaoDaAreaEfetiva * PORCENTO))}%`;
  return [pasto.retiroNome, `${formatarNumero(pasto.areaFormadaEmHa)} ha`, aee].join(' · ');
}

export function rotuloDaForrageira(forrageira: ForrageiraDoCatalogo) {
  return `${forrageira.nome} · ${forrageira.nomeCientifico}`;
}

export function diaEMes(dia: DiaDaFazenda) {
  const [, mes = '', diaDoMes = ''] = dia.split('-');
  return `${diaDoMes}/${mes}`;
}

export function revisadoPor(revisorNome: string, dia: DiaDaFazenda) {
  return `Revisado · ${revisorNome}, ${diaEMes(dia)}`;
}

export function mensagemDaGravacao(codigo: string) {
  return codigo === 'sem_conexao'
    ? 'Sem sinal: a escolha não foi gravada. Tente de novo.'
    : 'Não deu para gravar agora. Tente de novo em alguns minutos.';
}

export function revisaoConcluidaPor(revisorNome: string, dia: DiaDaFazenda) {
  return `Revisão concluída · ${revisorNome}, ${diaEMes(dia)}`;
}

export function mensagemDaConclusao(codigo: string) {
  if (codigo === 'revisao_com_pendencias') return 'Ainda há item sem revisar. Revise o que falta e conclua de novo.';
  if (codigo === 'sem_conexao') return 'Sem sinal: a revisão não foi concluída. Tente de novo.';
  return 'Não deu para concluir agora. Tente de novo em alguns minutos.';
}
