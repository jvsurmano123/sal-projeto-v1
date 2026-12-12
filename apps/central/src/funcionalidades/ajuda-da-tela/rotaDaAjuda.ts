import type { PublicoDaAjuda } from '@central/dominio';
import type { Densidade } from './BlocosDoPop.tsx';

export type CentralDeAjuda = { readonly para: string; readonly rotulo: string };

const DO_CAMPO = /^\/campo\/([^/]+)/u;
const DA_FAZENDA = /^\/fazenda\/([^/]+)/u;

function destino(rota: string, densidade: Densidade): CentralDeAjuda {
  const doCampo = DO_CAMPO.exec(rota)?.[1];
  if (densidade === 'campo' && doCampo !== undefined) {
    return { para: `/campo/${doCampo}/como-fazer`, rotulo: 'Ver todos os “Como fazer”' };
  }
  const daFazenda = DA_FAZENDA.exec(rota)?.[1];
  if (daFazenda !== undefined) return { para: `/fazenda/${daFazenda}/ajuda`, rotulo: 'Abrir a central de ajuda' };
  return { para: '/ajuda', rotulo: 'Abrir a central de ajuda' };
}

export function centralDeAjudaDaRota(rota: string, densidade: Densidade): CentralDeAjuda | null {
  if (densidade === 'campo' && !DO_CAMPO.test(rota)) return null;
  const central = destino(rota, densidade);
  return central.para === rota.replace(/\/+$/u, '') ? null : central;
}

export function publicoDaRota(rota: string): PublicoDaAjuda {
  return DO_CAMPO.test(rota) || DA_FAZENDA.test(rota) ? 'fazenda' : 'consultor';
}
