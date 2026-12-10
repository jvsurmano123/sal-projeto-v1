import { criarDiaDaFazenda } from '../../compartilhado/datas.ts';
import { formatarDiaBrasileiro } from '../datas.ts';
import type { DiaDaFazenda } from '../../compartilhado/datas.ts';
import type { AlertaEsperado, SanidadeParaAlerta } from '../tipos.ts';

const PRIMEIRO_MES = 1;
const ULTIMO_MES = 12;
const TAMANHO_DO_DIA = 10;

function fimDoMes(item: SanidadeParaAlerta): DiaDaFazenda | null {
  if (!Number.isInteger(item.ano) || item.mes < PRIMEIRO_MES || item.mes > ULTIMO_MES) return null;
  const dia = criarDiaDaFazenda(new Date(Date.UTC(item.ano, item.mes, 0)).toISOString().slice(0, TAMANHO_DO_DIA));
  return dia.ok ? dia.valor : null;
}

export function sanitarioAtrasado({
  sanidades,
  hoje,
}: {
  readonly sanidades: ReadonlyArray<SanidadeParaAlerta>;
  readonly hoje: DiaDaFazenda;
}): ReadonlyArray<AlertaEsperado> {
  return sanidades.flatMap((item) => {
    if (item.aplicada) return [];
    const fim = fimDoMes(item);
    if (fim === null || hoje <= fim) return [];
    return [
      {
        tipo: 'sanitario_atrasado',
        origemId: item.itemId,
        gravidade: 'atencao',
        titulo: `Sanitário atrasado · ${item.nome}`,
        detalhe: `Deveria ter sido aplicado até ${formatarDiaBrasileiro(fim)}`,
      },
    ];
  });
}
