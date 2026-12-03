import type {
  Fuso,
  OperacaoDoTrato,
  PastoDoPlanoDeTratos,
  PlanoDeTratosInformado,
  TratoExecutado,
} from '@central/dominio';
import type { Leitura } from '../compartilhado/portas.ts';
import type { RepositorioDeDocumentosDoAno } from '../documento-versionado/portas.ts';

export type RetiroDoPasto = { readonly pastoId: string; readonly retiroId: string };

export type OperacaoNoCampo = {
  readonly operacao: OperacaoDoTrato;
  readonly fusoDaFazenda: Fuso;
  readonly retiroDosPastos: ReadonlyArray<RetiroDoPasto>;
};

export type LeitorDosTratos = {
  readonly lerOperacaoVigente: (fazendaId: string, operacaoId: string) => Leitura<OperacaoNoCampo | null>;
  readonly lerTratosExecutados: (fazendaId: string, operacaoId: string) => Leitura<ReadonlyArray<TratoExecutado>>;
};

export type LeitorDoCadastroDoPlanoDeTratos = {
  readonly lerInsumosAtivos: (fazendaId: string) => Leitura<ReadonlyArray<string>>;
  readonly lerPastosAtivos: (fazendaId: string) => Leitura<ReadonlyArray<PastoDoPlanoDeTratos>>;
};

export type RepositorioDoPlanoDeTratos = RepositorioDeDocumentosDoAno<PlanoDeTratosInformado>;
