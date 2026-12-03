import type {
  AplicacaoSanitaria,
  CalendarioSanitarioInformado,
  Fuso,
  ItemDoCalendarioSanitario,
  LoteNoSanitario,
} from '@central/dominio';
import type { Leitura } from '../compartilhado/portas.ts';
import type { RepositorioDeDocumentosDoAno } from '../documento-versionado/portas.ts';

export type LoteDoSanitario = LoteNoSanitario & {
  readonly retiroId: string;
  readonly versao: number;
  readonly fusoDaFazenda: Fuso;
};

export type LeitorDoSanitario = {
  readonly lerLoteDoSanitario: (fazendaId: string, loteId: string) => Leitura<LoteDoSanitario | null>;
  readonly lerItemVigente: (fazendaId: string, itemId: string) => Leitura<ItemDoCalendarioSanitario | null>;
  readonly lerAplicacoes: (
    fazendaId: string,
    loteId: string,
    itemId: string,
  ) => Leitura<ReadonlyArray<AplicacaoSanitaria>>;
};

export type CategoriasVigentes = { readonly numero: number; readonly ids: ReadonlyArray<string> };

export type LeitorDoCadastroDoCalendarioSanitario = {
  readonly lerCategoriasVigentes: () => Leitura<CategoriasVigentes>;
  readonly lerProdutosSanitarios: (fazendaId: string) => Leitura<ReadonlyArray<string>>;
};

export type RepositorioDoCalendarioSanitario = RepositorioDeDocumentosDoAno<CalendarioSanitarioInformado>;
