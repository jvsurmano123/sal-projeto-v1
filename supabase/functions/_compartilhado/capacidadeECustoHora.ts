import type { CapacidadeECustoHoraGravados } from '@central/contratos';
import type { Resultado } from '@central/dominio';
import type { ErroDoCasoDeUso } from './falhaDoCasoDeUso.ts';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type DefinicaoDaCapacidadeECustoHora = {
  readonly chave: string;
  readonly autorId: string;
  readonly consultorId: string;
  readonly tipo: 'capacidade' | 'custo_hora';
  readonly valor: number;
  readonly vigenteDesde: string;
};

export type ServidorDaCapacidadeECustoHora = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly definir: (
    definicao: DefinicaoDaCapacidadeECustoHora,
  ) => Promise<Resultado<CapacidadeECustoHoraGravados, ErroDoCasoDeUso>>;
};
