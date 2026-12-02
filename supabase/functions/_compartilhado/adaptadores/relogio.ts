import type { Relogio } from '@central/aplicacao';
import { paraInstante } from '@central/dominio';

export const agoraEmMsDoServidor = (): number => performance.now();

export const relogioDoServidor = { agora: () => paraInstante(Date.now()) } satisfies Relogio;
