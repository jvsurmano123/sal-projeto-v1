import { CAMINHO_DAS_FAZENDAS } from '../casca';
import type { ResultadoDeBusca, TipoDeResultado } from './tipos.ts';

const TRECHO_DO_TIPO: Readonly<Record<TipoDeResultado, string>> = {
  cliente: '',
  fazenda: '',
  lote: '/lotes',
  pasto: '/pastos',
  entrega: '',
  documento: '',
};

export function caminhoDoResultadoDaBusca(resultado: ResultadoDeBusca): string | null {
  if (resultado.fazendaId === null) return null;
  const fazenda = `${CAMINHO_DAS_FAZENDAS}/${encodeURIComponent(resultado.fazendaId)}`;
  if (resultado.tipo === 'pasto') return `${fazenda}/pastos/${encodeURIComponent(resultado.id)}`;
  return `${fazenda}${TRECHO_DO_TIPO[resultado.tipo]}`;
}
