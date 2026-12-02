import type { Fracao } from '../compartilhado/fracao.ts';
import { marcar, type Marca } from '../compartilhado/marca.ts';
import { ehMesDoAno, type MesDoAno } from '../compartilhado/mesDoAno.ts';
import {
  ehFracao,
  ehPositivo,
  encontrarCampoInvalido,
  type RegraDoNumero,
  type RegrasDosCampos,
} from '../compartilhado/numeroMarcado.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import {
  criarFaixasDeLotacao,
  type ErroDeFaixasDeLotacao,
  type FaixasDeLotacao,
  type FaixasDeLotacaoInformadas,
} from './faixasDeLotacao.ts';

export type ParametrosDeManejoInformados = {
  readonly ofertaDeForragemNasAguas: number;
  readonly ofertaDeForragemNaSeca: number;
  readonly consumoDoPesoVivo: number;
  readonly faixasDeLotacao: FaixasDeLotacaoInformadas;
  readonly mesDeInicioDasAguas: number;
  readonly materiaSecaDaSilagem: number;
  readonly toneladasDeSilagemPorHectare: number;
};

type CamposDeManejo = {
  readonly ofertaDeForragemNasAguas: Fracao;
  readonly ofertaDeForragemNaSeca: Fracao;
  readonly consumoDoPesoVivo: Fracao;
  readonly faixasDeLotacao: FaixasDeLotacao;
  readonly mesDeInicioDasAguas: MesDoAno;
  readonly materiaSecaDaSilagem: Fracao;
  readonly toneladasDeSilagemPorHectare: number;
};

export type ParametrosDeManejo = Marca<CamposDeManejo, 'ParametrosDeManejo'>;

type CampoNumericoDeManejo = Exclude<keyof ParametrosDeManejoInformados, 'faixasDeLotacao'>;

export type ErroDeParametrosDeManejo =
  | {
      readonly codigo: 'parametro_de_manejo_invalido';
      readonly campo: CampoNumericoDeManejo;
      readonly informado: number;
    }
  | ErroDeFaixasDeLotacao;

const ehFracaoPositiva: RegraDoNumero = (informado) => ehFracao(informado) && informado > 0;

const REGRAS_DE_MANEJO: RegrasDosCampos<CampoNumericoDeManejo> = [
  ['ofertaDeForragemNasAguas', ehFracaoPositiva],
  ['ofertaDeForragemNaSeca', ehFracaoPositiva],
  ['consumoDoPesoVivo', ehFracaoPositiva],
  ['mesDeInicioDasAguas', ehMesDoAno],
  ['materiaSecaDaSilagem', ehFracaoPositiva],
  ['toneladasDeSilagemPorHectare', ehPositivo],
];

export function criarParametrosDeManejo(
  informado: ParametrosDeManejoInformados,
): Resultado<ParametrosDeManejo, ErroDeParametrosDeManejo> {
  const campo = encontrarCampoInvalido(informado, REGRAS_DE_MANEJO);
  if (campo !== undefined) {
    return falha({ codigo: 'parametro_de_manejo_invalido', campo, informado: informado[campo] });
  }
  const faixasDeLotacao = criarFaixasDeLotacao(informado.faixasDeLotacao);
  if (!faixasDeLotacao.ok) {
    return faixasDeLotacao;
  }
  return sucesso(montarParametrosDeManejo(informado, faixasDeLotacao.valor));
}

function montarParametrosDeManejo(
  informado: ParametrosDeManejoInformados,
  faixasDeLotacao: FaixasDeLotacao,
): ParametrosDeManejo {
  return marcar<CamposDeManejo, 'ParametrosDeManejo'>({
    ofertaDeForragemNasAguas: marcar<number, 'Fracao'>(informado.ofertaDeForragemNasAguas),
    ofertaDeForragemNaSeca: marcar<number, 'Fracao'>(informado.ofertaDeForragemNaSeca),
    consumoDoPesoVivo: marcar<number, 'Fracao'>(informado.consumoDoPesoVivo),
    faixasDeLotacao,
    mesDeInicioDasAguas: marcar<number, 'MesDoAno'>(informado.mesDeInicioDasAguas),
    materiaSecaDaSilagem: marcar<number, 'Fracao'>(informado.materiaSecaDaSilagem),
    toneladasDeSilagemPorHectare: informado.toneladasDeSilagemPorHectare,
  });
}
