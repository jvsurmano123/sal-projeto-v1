import { falha } from '@central/dominio';
import type { PortasDoSuporte } from '../../funcionalidades/suporte/portas.ts';

const INDISPONIVEL = { codigo: 'indisponivel', motivo: 'A fila do suporte ainda não está ligada ao banco.' } as const;

export const suporteIndisponivel: PortasDoSuporte = {
  lerChamados: () => Promise.resolve(falha(INDISPONIVEL)),
  lerCaptura: () => Promise.resolve(falha(INDISPONIVEL)),
  responderChamado: () => Promise.resolve(falha({ codigo: 'falha_no_servidor' })),
};
