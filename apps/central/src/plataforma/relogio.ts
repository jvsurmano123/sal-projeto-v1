import { paraInstante } from '@central/dominio';
import type { Relogio } from '@central/aplicacao';

export const relogioDoAparelho: Relogio = { agora: () => paraInstante(Date.now()) };
