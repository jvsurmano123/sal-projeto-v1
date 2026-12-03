import type { Resultado } from '@central/dominio';
import type {
  AjudaDaFazenda,
  AjustesDaFazenda,
  AvisoDaFazenda,
  DocumentosDaFazenda,
  EntregaRecebida,
  EstoqueDaFazenda,
  EventoDaLinhaDoTempo,
  HistoricoDeDistribuicoes,
  InicioDaFazenda,
  NutricaoDaFazenda,
  PastagemDaFazenda,
  PlanoTaticoDaFazenda,
  PreferenciasDaPessoa,
  RebanhoDaFazenda,
  ResultadoDeBusca,
  RevisaoDeSincronizacao,
} from './tipos.ts';

export type ErroDeExemplo = { readonly codigo: string };

type Leitura<T> = () => Promise<Resultado<T, ErroDeExemplo>>;

export type ExemplosDaFazenda = {
  readonly lerInicio: Leitura<InicioDaFazenda>;
  readonly lerRebanho: Leitura<RebanhoDaFazenda>;
  readonly lerPastagem: Leitura<PastagemDaFazenda>;
  readonly lerNutricao: Leitura<NutricaoDaFazenda>;
  readonly lerPlanoTatico: Leitura<PlanoTaticoDaFazenda>;
  readonly lerEstoque: Leitura<EstoqueDaFazenda>;
  readonly lerEntregas: Leitura<ReadonlyArray<EntregaRecebida>>;
  readonly lerRevisoes: Leitura<ReadonlyArray<RevisaoDeSincronizacao>>;
  readonly lerDocumentos: Leitura<DocumentosDaFazenda>;
  readonly lerLinhaDoTempo: Leitura<ReadonlyArray<EventoDaLinhaDoTempo>>;
  readonly lerDistribuicoes: Leitura<HistoricoDeDistribuicoes>;
  readonly lerAjuda: Leitura<AjudaDaFazenda>;
  readonly lerBusca: Leitura<ReadonlyArray<ResultadoDeBusca>>;
  readonly lerAvisos: Leitura<ReadonlyArray<AvisoDaFazenda>>;
  readonly lerAjustes: Leitura<AjustesDaFazenda>;
  readonly lerPreferencias: Leitura<PreferenciasDaPessoa>;
};
