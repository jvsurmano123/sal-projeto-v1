import type { PacoteDoCampo } from './pacoteDoCampo.ts';

const SEM_DADOS = {
  geradoEm: '',
  sequencia: 0,
  versoes: {},
  retiros: [],
  pastos: [],
  currais: [],
  sistemasDeTerminacao: [],
  capatazes: [],
  vedacoes: [],
  vedacoesPlanejadas: [],
  cochos: [],
  cochosDosLotes: [],
  categorias: [],
  racas: [],
  causasDeMorte: [],
  lotes: [],
  suplementos: [],
  formulas: [],
  pan: [],
  insumos: [],
  embalagens: [],
  camadas: [],
  calendarioSanitario: [],
  tratos: [],
  pluviometros: [],
  acoes: [],
  eventos: [],
} as const satisfies Omit<PacoteDoCampo, 'fazendaId' | 'nome' | 'fuso'>;

export function pacoteSemDados(fazendaId: string, nome: string, fuso: string): PacoteDoCampo {
  return { fazendaId, nome, fuso, ...SEM_DADOS };
}

export function pacoteBaixado(pacote: Pick<PacoteDoCampo, 'geradoEm'>): boolean {
  return pacote.geradoEm !== '';
}
