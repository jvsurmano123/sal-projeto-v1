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
    meus: meus.toSorted((um, outro) => um.diasRestantes - outro.diasRestantes),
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
      const hoje = gestao.hoje();
      const fazendas = [...new Set(visitas.valor.map(({ fazendaId }) => fazendaId))];
      const usuarios = await Promise.all(
        fazendas.map(async (fazendaId) => ({ fazendaId, usuario: await lerUsuarioNaFazenda(fazendaId) })),
      );
      const falhas = usuarios.flatMap(({ usuario }) => (usuario.ok ? [] : [usuario]));
      if (falhas[0] !== undefined) return falhas[0];
      const meus = usuarios.flatMap(({ fazendaId, usuario }) =>
        usuario.ok
          ? relatoriosAEntregar(
              visitas.valor.filter((visita) => visita.fazendaId === fazendaId),
              usuario.valor,
              hoje,
            )
          : [],
      );
      return sucesso(separar(visitas.valor, meus, hoje));
    }, [gestao, lerUsuarioNaFazenda, lerVisitas]),
  );
}

export type LeituraDosRelatorios = ReturnType<typeof useRelatoriosAEntregar>;
