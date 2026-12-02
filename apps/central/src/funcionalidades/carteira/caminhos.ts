import { CAMINHO_DAS_FAZENDAS } from '../casca';

export const ABAS_DO_NUCLEO = [
  { id: 'pastos', rotulo: 'Pastos' },
  { id: 'lotacao', rotulo: 'Lotação' },
  { id: 'planejamento-forrageiro', rotulo: 'Planejamento forrageiro' },
  { id: 'pan', rotulo: 'PAN' },
  { id: 'ajustes-locais', rotulo: 'Ajustes locais' },
] as const;

export type AbaDoNucleo = (typeof ABAS_DO_NUCLEO)[number]['id'];

export const ABA_INICIAL: AbaDoNucleo = 'pastos';

export function enderecoDaFazenda(fazendaId: string, aba: AbaDoNucleo = ABA_INICIAL) {
  return `${CAMINHO_DAS_FAZENDAS}/${encodeURIComponent(fazendaId)}/${aba}`;
}

export function abaDoEndereco(caminho: string): AbaDoNucleo {
  const ultimo = caminho
    .split('/')
    .filter((parte) => parte !== '')
    .at(-1);
  return ABAS_DO_NUCLEO.find((aba) => aba.id === ultimo)?.id ?? ABA_INICIAL;
}

export function localDaFazenda(fazenda: { readonly municipio: string | undefined; readonly uf: string | undefined }) {
  if (fazenda.municipio === undefined) return fazenda.uf ?? '';
  return fazenda.uf === undefined ? fazenda.municipio : `${fazenda.municipio}-${fazenda.uf}`;
}

export function plural(quantidade: number, singular: string, varios: string) {
  return `${quantidade.toLocaleString('pt-BR')} ${quantidade === 1 ? singular : varios}`;
}
