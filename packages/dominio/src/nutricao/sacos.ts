import { marcar, type Marca } from '../compartilhado/marca.ts';
import {
  criarNumeroMarcado,
  ehInteiroNaoNegativo,
  ehPositivo,
  type ErroDeNumero,
} from '../compartilhado/numeroMarcado.ts';
import type { Resultado } from '../compartilhado/resultado.ts';
import { paraGramas, type Quilos } from './quilos.ts';

export const SEM_PESO_DO_SACO = { tipo: 'sem_peso_do_saco' } as const;

export type SemPesoDoSaco = typeof SEM_PESO_DO_SACO;

export type Sacos = Marca<number, 'Sacos'>;

export type PesoDoSaco = Marca<number, 'PesoDoSaco'>;

export type ErroDeSacos = ErroDeNumero<'sacos_invalidos'>;

export type ErroDePesoDoSaco = ErroDeNumero<'peso_do_saco_invalido'>;

export function criarSacos(informado: number): Resultado<Sacos, ErroDeSacos> {
  return criarNumeroMarcado<'Sacos', 'sacos_invalidos'>(informado, ehInteiroNaoNegativo, 'sacos_invalidos');
}

export function criarPesoDoSaco(informado: number): Resultado<PesoDoSaco, ErroDePesoDoSaco> {
  return criarNumeroMarcado<'PesoDoSaco', 'peso_do_saco_invalido'>(informado, ehPositivo, 'peso_do_saco_invalido');
}

export function sacosParaQuilos(quilos: Quilos, pesoDoSaco: PesoDoSaco | SemPesoDoSaco): Sacos | SemPesoDoSaco {
  if (typeof pesoDoSaco !== 'number') {
    return SEM_PESO_DO_SACO;
  }
  return marcar<number, 'Sacos'>(Math.ceil(paraGramas(quilos) / paraGramas(pesoDoSaco)));
}

export function somarSacos(parcelas: ReadonlyArray<Sacos | SemPesoDoSaco>): Sacos | SemPesoDoSaco {
  return parcelas.reduce<Sacos | SemPesoDoSaco>(
    (soma, parcela) =>
      typeof soma === 'number' && typeof parcela === 'number'
        ? marcar<number, 'Sacos'>(soma + parcela)
        : SEM_PESO_DO_SACO,
    marcar<number, 'Sacos'>(0),
  );
}
