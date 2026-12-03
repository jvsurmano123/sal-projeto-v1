import { CAMINHO_DAS_FAZENDAS } from '../casca';
import { ABA_INICIAL, type AbaDoNucleo } from './abasDoCliente.ts';

export function enderecoDaFazenda(fazendaId: string, aba: AbaDoNucleo = ABA_INICIAL) {
  return `${CAMINHO_DAS_FAZENDAS}/${encodeURIComponent(fazendaId)}/${aba}`;
}

export function localDaFazenda(fazenda: { readonly municipio: string | undefined; readonly uf: string | undefined }) {
  if (fazenda.municipio === undefined) return fazenda.uf ?? '';
  return fazenda.uf === undefined ? fazenda.municipio : `${fazenda.municipio}-${fazenda.uf}`;
}

export function plural(quantidade: number, singular: string, varios: string) {
  return `${quantidade.toLocaleString('pt-BR')} ${quantidade === 1 ? singular : varios}`;
}
