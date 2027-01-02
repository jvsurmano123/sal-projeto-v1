import type { LeitorDoRelatorioDaVisita } from '@central/aplicacao';
import {
  prazoDoRelatorio,
  relatoriosAEntregar,
  sucesso,
  type RelatorioAEntregar,
  type VisitaSemRelatorio,
} from '@central/dominio';
import { useCallback } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { useLeitura } from '../../comum';

export type RelatoriosPendentes = {
  readonly meus: ReadonlyArray<RelatorioAEntregar>;
  readonly fazendasComAtrasoDeOutros: ReadonlyArray<string>;
};

function separar(
  visitas: ReadonlyArray<VisitaSemRelatorio>,
  meus: ReadonlyArray<RelatorioAEntregar>,
  hoje: string,
): RelatoriosPendentes {
  const minhas = new Set(meus.map(({ visitaId }) => visitaId));
  const deOutros = visitas.filter(({ visitaId }) => !minhas.has(visitaId));
  return {
    meus,
    fazendasComAtrasoDeOutros: deOutros
      .filter((visita) => prazoDoRelatorio(visita, hoje)?.situacao === 'atrasado')
      .map(({ fazendaId }) => fazendaId),
  };
}

export function useRelatoriosAEntregar(lerVisitas: LeitorDoRelatorioDaVisita['lerVisitasSemRelatorio']) {
  const { gestao, lerUsuarioNaFazenda } = useCasosDeUso();
  return useLeitura(
    useCallback(async () => {
      const visitas = await lerVisitas();
      if (!visitas.ok) return visitas;
      const [primeira] = visitas.valor;
      if (primeira === undefined) return sucesso({ meus: [], fazendasComAtrasoDeOutros: [] });
      const usuario = await lerUsuarioNaFazenda(primeira.fazendaId);
      if (!usuario.ok) return usuario;
      const hoje = gestao.hoje();
      return sucesso(separar(visitas.valor, relatoriosAEntregar(visitas.valor, usuario.valor, hoje), hoje));
    }, [gestao, lerUsuarioNaFazenda, lerVisitas]),
  );
}

export type LeituraDosRelatorios = ReturnType<typeof useRelatoriosAEntregar>;
