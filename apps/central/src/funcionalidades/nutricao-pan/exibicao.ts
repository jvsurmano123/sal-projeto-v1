import type { AlteracaoDaCelula, CelulaPlanejada, VersaoDoPan } from '@central/dominio';
import { TEXTO_SEM_SUPLEMENTACAO, type CelulaInvalida } from './entrada.ts';
import { formatarInteiro } from './textos.ts';

export type AparenciaDaCelula = 'normal' | 'alterada' | 'invalida' | 'sem_plano' | 'sem_cabecas';

export type CelulaExibida = {
  readonly texto: string;
  readonly legenda: string;
  readonly detalhe?: string;
  readonly aparencia: AparenciaDaCelula;
};

export function celulaDoMes(versao: VersaoDoPan, categoria: string, mes: number): CelulaPlanejada | undefined {
  return versao.celulas.find((celula) => celula.categoria === categoria && celula.mes === mes);
}

function aparenciaComAlteracao(
  alteracao: AlteracaoDaCelula | undefined,
  oQueMudou: 'mudouPlano' | 'mudouCabecas',
): AparenciaDaCelula {
  return alteracao?.[oQueMudou] === true ? 'alterada' : 'normal';
}

function exibirSemPlano(planejada: CelulaPlanejada | undefined): CelulaExibida {
  const cabecas = planejada?.cabecas ?? 0;
  if (cabecas === 0) return { texto: '—', legenda: '0 cab', aparencia: 'sem_cabecas' };
  return { texto: '', legenda: 'sem plano', detalhe: `${formatarInteiro(cabecas)} cab`, aparencia: 'sem_plano' };
}

export function exibirPlano(
  planejada: CelulaPlanejada | undefined,
  contexto: {
    readonly invalida: CelulaInvalida | undefined;
    readonly alteracao: AlteracaoDaCelula | undefined;
    readonly nomeDoSuplemento: (id: string) => string;
  },
): CelulaExibida {
  const celula = planejada?.celula ?? { tipo: 'vazia' };
  if (contexto.invalida !== undefined) {
    const nome = celula.tipo === 'suplemento' ? contexto.nomeDoSuplemento(celula.suplemento) : '';
    return { texto: contexto.invalida.texto, legenda: nome, detalhe: contexto.invalida.motivo, aparencia: 'invalida' };
  }
  const alterada = aparenciaComAlteracao(contexto.alteracao, 'mudouPlano');
  switch (celula.tipo) {
    case 'suplemento':
      return {
        texto: formatarInteiro(celula.consumo),
        legenda: contexto.nomeDoSuplemento(celula.suplemento),
        aparencia: alterada,
      };
    case 'sem_suplementacao':
      return { texto: TEXTO_SEM_SUPLEMENTACAO, legenda: 'explícito', aparencia: alterada };
    case 'vazia':
      return exibirSemPlano(planejada);
  }
}

export function exibirCabecas(
  planejada: CelulaPlanejada | undefined,
  contexto: { readonly invalida: CelulaInvalida | undefined; readonly alteracao: AlteracaoDaCelula | undefined },
): CelulaExibida {
  if (contexto.invalida !== undefined) {
    return { texto: contexto.invalida.texto, legenda: '', detalhe: contexto.invalida.motivo, aparencia: 'invalida' };
  }
  return {
    texto: formatarInteiro(planejada?.cabecas ?? 0),
    legenda: '',
    aparencia: aparenciaComAlteracao(contexto.alteracao, 'mudouCabecas'),
  };
}
