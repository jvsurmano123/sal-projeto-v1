import type { PaginaDoCliente } from '@central/aplicacao';
import type { LeitoresReaisDaPagina } from './nucleoReal.ts';

export function paginaComLeitoresReais(
  exemplo: PaginaDoCliente,
  reais: LeitoresReaisDaPagina | undefined,
): PaginaDoCliente {
  if (reais === undefined) return exemplo;
  return {
    visao: { ...exemplo.visao, ...reais.visao },
    rebanho: { ...exemplo.rebanho, ...reais.rebanho },
    nutricao: { ...exemplo.nutricao, ...reais.nutricao },
    pastagem: { ...exemplo.pastagem, ...reais.pastagem },
    planos: { ...exemplo.planos, ...reais.planos },
    estoque: { ...exemplo.estoque, ...reais.estoque },
    rotina: { ...exemplo.rotina, ...reais.rotina },
    documentos: { ...exemplo.documentos, ...reais.documentos },
    cadastro: { ...exemplo.cadastro, ...reais.cadastro },
  };
}
