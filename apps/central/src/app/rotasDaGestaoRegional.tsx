import type { RouteObject } from 'react-router';
import { TelaContratos } from '../funcionalidades/administracao';
import { CAMINHOS_DA_MAXIMA as C } from '../funcionalidades/casca';
import {
  TelaAprovacoes,
  TelaCapacidade,
  TelaCarteiraDaRegiao,
  TelaCustoDeIa,
  TelaDistribuirCarteira,
  TelaEquipe,
  TelaMargem,
  TelaNucleoDaRegiao,
  TelaRelatorioGerencial,
  TelaSatisfacao,
} from '../funcionalidades/gestao-regional';
import { daArea } from './rotasPorPapel.tsx';

export function rotasDaGestaoRegional(): RouteObject[] {
  return [
    ...daArea('gestao', {
      [C.equipe]: <TelaEquipe />,
      [C.carteiraDaRegiao]: <TelaCarteiraDaRegiao />,
      [C.nucleoDaRegiao]: <TelaNucleoDaRegiao />,
      [C.aprovacoes]: <TelaAprovacoes />,
      [C.contratos]: <TelaContratos />,
      [C.capacidade]: <TelaCapacidade />,
      [C.satisfacao]: <TelaSatisfacao />,
      [C.distribuir]: <TelaDistribuirCarteira />,
      [C.relatorio]: <TelaRelatorioGerencial />,
    }),
    ...daArea('diretoria', {
      [C.margem]: <TelaMargem />,
      [C.custoDeIa]: <TelaCustoDeIa />,
    }),
  ];
}
