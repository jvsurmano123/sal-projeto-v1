import type { DocumentoDoPadraoDeManejo } from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type {
  AjusteDaFazendaRegistrado,
  LeitorDeForrageiras,
  RepositorioDeAjustesDaFazenda,
  RepositorioDoPadraoDeManejo,
  TabelaDeForrageirasPublicada,
} from '../padroes/portas.ts';
import { criarFalhaProgramada, responder } from './emMemoria.ts';

export type RepositorioDoPadraoDeManejoEmMemoria = RepositorioDoPadraoDeManejo & {
  readonly documento: () => DocumentoDoPadraoDeManejo | undefined;
  readonly falharAoLer: (falha: FalhaDeConexao) => void;
};

export function criarRepositorioDoPadraoDeManejoEmMemoria(): RepositorioDoPadraoDeManejoEmMemoria {
  let guardado: DocumentoDoPadraoDeManejo | undefined;
  const falhaProgramada = criarFalhaProgramada();
  return {
    ler: () => responder(falhaProgramada, () => guardado ?? null),
    salvar: (documento) =>
      responder(falhaProgramada, () => {
        guardado = documento;
        return documento;
      }),
    documento: () => guardado,
    falharAoLer: falhaProgramada.falharAoLer,
  };
}

export type RepositorioDeAjustesDaFazendaEmMemoria = RepositorioDeAjustesDaFazenda & {
  readonly ajuste: (fazendaId: string) => AjusteDaFazendaRegistrado | undefined;
  readonly falharAoLer: (falha: FalhaDeConexao) => void;
};

export function criarRepositorioDeAjustesDaFazendaEmMemoria(): RepositorioDeAjustesDaFazendaEmMemoria {
  const ajustes = new Map<string, AjusteDaFazendaRegistrado>();
  const falhaProgramada = criarFalhaProgramada();
  return {
    ler: (fazendaId) => responder(falhaProgramada, () => ajustes.get(fazendaId) ?? null),
    salvar: (fazendaId, ajuste) =>
      responder(falhaProgramada, () => {
        ajustes.set(fazendaId, ajuste);
        return ajuste;
      }),
    ajuste: (fazendaId) => ajustes.get(fazendaId),
    falharAoLer: falhaProgramada.falharAoLer,
  };
}

export type LeitorDeForrageirasEmMemoria = LeitorDeForrageiras & {
  readonly publicar: (tabela: TabelaDeForrageirasPublicada) => void;
  readonly falharAoLer: (falha: FalhaDeConexao) => void;
};

export function criarLeitorDeForrageirasEmMemoria(
  inicial?: TabelaDeForrageirasPublicada,
): LeitorDeForrageirasEmMemoria {
  let vigente = inicial ?? null;
  const falhaProgramada = criarFalhaProgramada();
  return {
    lerVigente: () => responder(falhaProgramada, () => vigente),
    publicar: (tabela) => {
      vigente = tabela;
    },
    falharAoLer: falhaProgramada.falharAoLer,
  };
}
