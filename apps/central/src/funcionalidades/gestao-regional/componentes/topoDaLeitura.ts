import type { SituacaoDaLeitura } from '../../comum';
import type { OrigemDosDados } from '../tipos.ts';

export function topoDaLeitura<T extends { readonly origem: OrigemDosDados; readonly regiao: string }>(
  situacao: SituacaoDaLeitura<T>,
  complemento: (valor: T) => string = () => '',
): { readonly sobretitulo: string; readonly origem: OrigemDosDados } {
  if (situacao.tipo !== 'pronta') return { sobretitulo: 'Gestão', origem: 'banco' };
  const { valor } = situacao;
  return { sobretitulo: `Gestão · ${valor.regiao}${complemento(valor)}`, origem: valor.origem };
}
