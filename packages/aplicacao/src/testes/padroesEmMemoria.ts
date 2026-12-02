import type { DocumentoDasForrageiras, DocumentoDoPadraoDeManejo } from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type {
  AjusteDaFazendaRegistrado,
  RepositorioDasForrageiras,
  RepositorioDeAjustesDaFazenda,
  RepositorioDoPadraoDeManejo,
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

export type RepositorioDasForrageirasEmMemoria = RepositorioDasForrageiras & {
  readonly documento: () => DocumentoDasForrageiras | undefined;
  readonly falharAoLer: (falha: FalhaDeConexao) => void;
};

export function criarRepositorioDasForrageirasEmMemoria(
  inicial?: DocumentoDasForrageiras,
): RepositorioDasForrageirasEmMemoria {
  let guardado = inicial;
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
