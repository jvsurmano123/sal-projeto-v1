import {
  criarDiaDaFazenda,
  criarFuso,
  paraInstante,
  type DiaDaFazenda,
  type Fuso,
  type Instante,
} from '../compartilhado/datas.ts';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import { paraIdDeEvento, type IdDeEvento } from '../compartilhado/ids.ts';
import type { Resultado } from '../compartilhado/resultado.ts';
import { criarCabecas, type Cabecas } from '../compartilhado/cabecas.ts';
import { criarDias, type Dias } from '../compartilhado/dias.ts';
import { criarFracao, type Fracao } from '../compartilhado/fracao.ts';
import { criarHectares, type Hectares } from '../compartilhado/hectares.ts';
import { criarReaisPorKg, type ReaisPorKg } from '../compartilhado/dinheiro.ts';
import { criarMesDoAno, type MesDoAno } from '../compartilhado/mesDoAno.ts';
import { criarGramasPorCabecaDia, type GramasPorCabecaDia } from '../nutricao/gramasPorCabecaDia.ts';
import { criarQuilos, type Quilos } from '../nutricao/quilos.ts';
import { criarPesoDoSaco, type PesoDoSaco } from '../nutricao/sacos.ts';
import { criarKgMsPorHa, type KgMsPorHa } from '../pastagem/kgMsPorHa.ts';
import type { SuporteNasEpocas } from '../pastagem/capacidadeDeSuporte.ts';
import { criarKgPvPorHa, type KgPvPorHa } from '../pastagem/kgPvPorHa.ts';
import {
  criarParametrosDaForrageira,
  type ParametrosDaForrageira,
  type ParametrosDaForrageiraInformados,
} from '../pastagem/parametrosDaForrageira.ts';
import {
  criarParametrosDeManejo,
  type ParametrosDeManejo,
  type ParametrosDeManejoInformados,
} from '../pastagem/parametrosDeManejo.ts';
import {
  parametrosEfetivosDoPasto,
  type AjusteLocalDoPasto,
  type PadraoDoPasto,
  type ParametrosDoPasto,
} from '../pastagem/parametrosDoPasto.ts';
import { validarCurvaDeGanho, type CurvaDeGanho, type CurvaDeGanhoInformada } from '../planejamento/curvaDeGanho.ts';
import { criarVedacao, type Vedacao } from '../pastagem/vedacao.ts';
import { criarDosePorHectare, type DosePorHectare } from '../tratos/tratoExecutado.ts';
import {
  criarTabelaDeUaDeReferencia,
  type TabelaDeUaDeReferencia,
  type UaDeReferenciaInformada,
} from '../rebanho/categoriaAnimal.ts';
import { criarPesoMedio, type OrigemDoPeso, type PesoMedio } from '../rebanho/pesoMedio.ts';
import {
  criarTamanhoMaximoDeLote,
  type ClasseDeTamanhoDeLote,
  type TamanhoMaximoDeLote,
} from '../rebanho/tamanhoMaximoDeLote.ts';

const DIGITOS_DO_FINAL_DO_UUID = 12;
const INSTANTE_ISO_COM_FUSO = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

function valorDaFabrica<T, E>(resultado: Resultado<T, E>, informado: string): T {
  if (!resultado.ok) {
    throw new ErroInterno(`Fábrica de teste recebeu valor inválido: ${informado}`);
  }
  return resultado.valor;
}

export function diaDeTeste(texto: string): DiaDaFazenda {
  return valorDaFabrica(criarDiaDaFazenda(texto), texto);
}

export function fusoDeTeste(nome: string): Fuso {
  return valorDaFabrica(criarFuso(nome), nome);
}

export function instanteDeTeste(isoComFuso: string): Instante {
  if (!INSTANTE_ISO_COM_FUSO.test(isoComFuso)) {
    throw new ErroInterno(`Fábrica de teste exige instante ISO com fuso: ${isoComFuso}`);
  }
  return paraInstante(Date.parse(isoComFuso));
}

export function cabecasDeTeste(cabecas: number): Cabecas {
  return valorDaFabrica(criarCabecas(cabecas), String(cabecas));
}

export function hectaresDeTeste(hectares: number): Hectares {
  return valorDaFabrica(criarHectares(hectares), String(hectares));
}

export function kgMsPorHaDeTeste(materiaSecaPorHectare: number): KgMsPorHa {
  return valorDaFabrica(criarKgMsPorHa(materiaSecaPorHectare), String(materiaSecaPorHectare));
}

export function kgPvPorHaDeTeste(pesoVivoPorHectare: number): KgPvPorHa {
  return valorDaFabrica(criarKgPvPorHa(pesoVivoPorHectare), String(pesoVivoPorHectare));
}

export function suporteNasEpocasDeTeste({
  nasAguas,
  naSeca,
  mediaDoAno,
}: Readonly<Record<keyof SuporteNasEpocas, number>>): SuporteNasEpocas {
  return {
    nasAguas: kgPvPorHaDeTeste(nasAguas),
    naSeca: kgPvPorHaDeTeste(naSeca),
    mediaDoAno: kgPvPorHaDeTeste(mediaDoAno),
  };
}

export function vedacaoDeTeste(inicio: string, fim: string): Vedacao {
  return valorDaFabrica(criarVedacao({ inicio: diaDeTeste(inicio), fim: diaDeTeste(fim) }), `${inicio} a ${fim}`);
}

export function pesoMedioDeTeste(quilos: number, origem: OrigemDoPeso): PesoMedio {
  return valorDaFabrica(criarPesoMedio(quilos, origem), `${String(quilos)} kg (${origem})`);
}

export function fracaoDeTeste(informado: number): Fracao {
  return valorDaFabrica(criarFracao(informado), String(informado));
}

export function tamanhoMaximoDeLoteDeTeste(
  informado: Readonly<Record<ClasseDeTamanhoDeLote, number>>,
): TamanhoMaximoDeLote {
  return valorDaFabrica(criarTamanhoMaximoDeLote(informado), JSON.stringify(informado));
}

export function tabelaDeUaDeReferenciaDeTeste(informado: UaDeReferenciaInformada): TabelaDeUaDeReferencia {
  return valorDaFabrica(criarTabelaDeUaDeReferencia(informado), JSON.stringify(informado));
}

export function parametrosDaForrageiraDeTeste(informado: ParametrosDaForrageiraInformados): ParametrosDaForrageira {
  return valorDaFabrica(criarParametrosDaForrageira(informado), JSON.stringify(informado));
}

export function parametrosDeManejoDeTeste(informado: ParametrosDeManejoInformados): ParametrosDeManejo {
  return valorDaFabrica(criarParametrosDeManejo(informado), JSON.stringify(informado));
}

export function parametrosDoPastoDeTeste(padrao: PadraoDoPasto, ajuste?: AjusteLocalDoPasto): ParametrosDoPasto {
  return valorDaFabrica(parametrosEfetivosDoPasto(padrao, ajuste), JSON.stringify(ajuste ?? 'padrão'));
}

export function idDeEventoDeTeste(numero: number): IdDeEvento {
  const final = String(numero).padStart(DIGITOS_DO_FINAL_DO_UUID, '0');
  const texto = `00000000-0000-7000-8000-${final}`;
  return valorDaFabrica(paraIdDeEvento(texto), texto);
}

export function diasDeTeste(dias: number): Dias {
  return valorDaFabrica(criarDias(dias), String(dias));
}

export function mesDoAnoDeTeste(mes: number): MesDoAno {
  return valorDaFabrica(criarMesDoAno(mes), String(mes));
}

export function curvaDeGanhoDeTeste(informada: CurvaDeGanhoInformada): CurvaDeGanho {
  return valorDaFabrica(validarCurvaDeGanho(informada), JSON.stringify(informada));
}

export function gramasPorCabecaDiaDeTeste(gramas: number): GramasPorCabecaDia {
  return valorDaFabrica(criarGramasPorCabecaDia(gramas), String(gramas));
}

export function quilosDeTeste(quilos: number): Quilos {
  return valorDaFabrica(criarQuilos(quilos), String(quilos));
}

export function pesoDoSacoDeTeste(quilos: number): PesoDoSaco {
  return valorDaFabrica(criarPesoDoSaco(quilos), String(quilos));
}

export function reaisPorKgDeTeste(reaisPorKg: number): ReaisPorKg {
  return valorDaFabrica(criarReaisPorKg(reaisPorKg), String(reaisPorKg));
}

export function dosePorHectareDeTeste(quilosPorHectare: number): DosePorHectare {
  return valorDaFabrica(criarDosePorHectare(quilosPorHectare), String(quilosPorHectare));
}
export { IDS_DO_CAMPO } from './idsDoCampoDeTeste.ts';
export { HOJE_NO_CAMPO, lancamentoDeTeste, pacoteDoCampoDeTeste, usuarioDoCampo } from './pacoteDoCampoDeTeste.ts';

export { CENARIO_DO_REBANHO_DA_EPOCA } from './cenarioDoRebanhoDaEpoca.ts';
