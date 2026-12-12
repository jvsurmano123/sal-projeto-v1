import type { CargaDoConsultor, EquipeDeExemplo } from '../../funcionalidades/gestao-regional/portas.ts';

function percentual(horas: number, capacidade: number) {
  return Math.round((horas / capacidade) * 100);
}

export function equipeComCarga(equipe: EquipeDeExemplo, carga: ReadonlyArray<CargaDoConsultor>): EquipeDeExemplo {
  const consultores = equipe.consultores.map((consultor) => {
    const dele = carga.find(({ id }) => id === consultor.id);
    return dele === undefined ? consultor : { ...consultor, horas: dele.horas, capacidade: dele.capacidade };
  });
  const comBase = consultores.flatMap(({ horas, capacidade }) =>
    horas === null || capacidade === null || capacidade === 0 ? [] : [percentual(horas, capacidade)],
  );
  return {
    ...equipe,
    consultores,
    cargaMedia: comBase.length === 0 ? null : Math.round(comBase.reduce((a, b) => a + b, 0) / comBase.length),
    consultoresAcimaDaCapacidade: comBase.length === 0 ? null : comBase.filter((valor) => valor > 100).length,
  };
}
