import type { ClasseDeTamanhoDeLote, PadraoDeManejoInformado, ParametrosDeManejoInformados } from '@central/dominio';
import { nomeDoGrupo } from './formatos.ts';

type CampoNumericoDeManejo = Exclude<keyof ParametrosDeManejoInformados, 'faixasDeLotacao'>;

export const ROTULO_DO_PARAMETRO: Readonly<Record<CampoNumericoDeManejo, string>> = {
  ofertaDeForragemNasAguas: 'OF nas águas',
  ofertaDeForragemNaSeca: 'OF na seca',
  consumoDoPesoVivo: 'consumo',
  mesDeInicioDasAguas: 'mês de início das águas',
  materiaSecaDaSilagem: 'matéria seca da silagem',
  toneladasDeSilagemPorHectare: 'silagem por hectare',
};

export const ROTULO_DA_CLASSE: Readonly<Record<ClasseDeTamanhoDeLote, string>> = {
  bezerros: 'Bezerros',
  garrotes: 'Garrotes',
  engorda: 'Engorda',
  bezerras: 'Bezerras',
  novilhas_vacas: 'Novilhas e vacas',
};

const CAMPOS_NUMERICOS: ReadonlyArray<CampoNumericoDeManejo> = [
  'ofertaDeForragemNasAguas',
  'ofertaDeForragemNaSeca',
  'consumoDoPesoVivo',
  'mesDeInicioDasAguas',
  'materiaSecaDaSilagem',
  'toneladasDeSilagemPorHectare',
];

export const CLASSES_DE_TAMANHO: ReadonlyArray<ClasseDeTamanhoDeLote> = [
  'bezerros',
  'garrotes',
  'engorda',
  'bezerras',
  'novilhas_vacas',
];

function mudancasDosParametros(antes: ParametrosDeManejoInformados, depois: ParametrosDeManejoInformados) {
  const campos = CAMPOS_NUMERICOS.flatMap((campo) =>
    Object.is(antes[campo], depois[campo]) ? [] : [ROTULO_DO_PARAMETRO[campo]],
  );
  const { faixasDeLotacao: faixasAntes } = antes;
  const { faixasDeLotacao: faixasDepois } = depois;
  const faixasMudaram =
    faixasAntes.limiteDoVerde !== faixasDepois.limiteDoVerde ||
    faixasAntes.limiteDoAmarelo !== faixasDepois.limiteDoAmarelo;
  return faixasMudaram ? [...campos, 'faixas de lotação'] : campos;
}

function mudancasDoTamanho(antes: PadraoDeManejoInformado, depois: PadraoDeManejoInformado) {
  return CLASSES_DE_TAMANHO.flatMap((classe) =>
    Object.is(antes.tamanhoMaximoDeLote[classe], depois.tamanhoMaximoDeLote[classe])
      ? []
      : [ROTULO_DA_CLASSE[classe].toLocaleLowerCase('pt-BR')],
  );
}

function curvaComoTexto(padrao: PadraoDeManejoInformado, grupo: string) {
  const curva = padrao.curvasDeGanho.find((candidata) => candidata.grupo === grupo)?.curva;
  return curva === undefined ? '' : JSON.stringify(curva);
}

function mudancasDasCurvas(antes: PadraoDeManejoInformado, depois: PadraoDeManejoInformado) {
  const grupos = new Set([...antes.curvasDeGanho, ...depois.curvasDeGanho].map(({ grupo }) => grupo));
  return [...grupos].flatMap((grupo) =>
    curvaComoTexto(antes, grupo) === curvaComoTexto(depois, grupo)
      ? []
      : [`curva do ${nomeDoGrupo(grupo).toLocaleLowerCase('pt-BR')}`],
  );
}

export function mudancasDoPadrao(antes: PadraoDeManejoInformado, depois: PadraoDeManejoInformado) {
  return [
    ...mudancasDosParametros(antes.parametros, depois.parametros),
    ...mudancasDoTamanho(antes, depois),
    ...mudancasDasCurvas(antes, depois),
  ];
}
