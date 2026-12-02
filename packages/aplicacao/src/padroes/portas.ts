import type { AjusteLocalDaFazenda, DocumentoDoPadraoDeManejo, Instante } from '@central/dominio';
import type { Leitura } from '../compartilhado/portas.ts';

export type AjusteDaFazendaRegistrado = {
  readonly ajuste: AjusteLocalDaFazenda;
  readonly autorId: string;
  readonly registradoEm: Instante;
};

export type RepositorioDoPadraoDeManejo = {
  readonly ler: () => Leitura<DocumentoDoPadraoDeManejo | null>;
  readonly salvar: (documento: DocumentoDoPadraoDeManejo) => Leitura<DocumentoDoPadraoDeManejo>;
};

export type RepositorioDeAjustesDaFazenda = {
  readonly ler: (fazendaId: string) => Leitura<AjusteDaFazendaRegistrado | null>;
  readonly salvar: (fazendaId: string, ajuste: AjusteDaFazendaRegistrado) => Leitura<AjusteDaFazendaRegistrado>;
};
