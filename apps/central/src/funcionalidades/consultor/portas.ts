import type { Resultado } from '@central/dominio';
import type {
  AgenteConectado,
  AjudaDoConsultor,
  CadastroDeClientes,
  ConhecimentoDoConsultor,
  ConversaDoAssistente,
  DespesasDoMes,
  ImplantacaoDaFazenda,
  NotificacoesDoConsultor,
  PerfilDoConsultor,
  PrevisaoDeNucleoDaCarteira,
  ResultadoDeBusca,
} from './tipos.ts';

export type ErroDeExemplo = { readonly codigo: string };

type Leitura<T> = () => Promise<Resultado<T, ErroDeExemplo>>;

export type ExemplosDoConsultor = {
  readonly lerDespesas: Leitura<DespesasDoMes>;
  readonly lerConhecimento: Leitura<ConhecimentoDoConsultor>;
  readonly lerConversa: Leitura<ConversaDoAssistente>;
  readonly lerBusca: Leitura<ReadonlyArray<ResultadoDeBusca>>;
  readonly lerNotificacoes: Leitura<NotificacoesDoConsultor>;
  readonly lerPrevisaoDeNucleo: Leitura<PrevisaoDeNucleoDaCarteira>;
  readonly lerCadastroDeClientes: Leitura<CadastroDeClientes>;
  readonly lerImplantacao: Leitura<ImplantacaoDaFazenda>;
  readonly lerAjuda: Leitura<AjudaDoConsultor>;
  readonly lerPerfil: Leitura<PerfilDoConsultor>;
  readonly lerAgentes: Leitura<ReadonlyArray<AgenteConectado>>;
};
