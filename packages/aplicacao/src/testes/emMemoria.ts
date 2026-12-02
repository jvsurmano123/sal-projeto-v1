import {
  falha,
  sucesso,
  type AjusteLocalDaFazenda,
  type DocumentoVersionado,
  type Instante,
  type PapelNaEquipeMaxima,
} from '@central/dominio';
import type {
  Autenticador,
  ErroDeEntrarComEmail,
  EstadoDaSessao,
  FalhaDeConexao,
  LeitorDePapeisNaEquipeMaxima,
} from '../autorizacao/portas.ts';
import type { Relogio } from '../compartilhado/portas.ts';
import type { RepositorioDeDocumentos } from '../documento-versionado/portas.ts';
import type {
  LeitorDePadroes,
  LeitorDePastagem,
  PadroesVigentes,
  ParametrosDoPastoNaFazenda,
  PastoDaFazenda,
  VedacaoDoPasto,
} from '../pastagem/portas.ts';
import type { LeitorDeRebanho, LoteAtivo } from '../rebanho/portas.ts';

export type ContaEmMemoria = {
  readonly usuarioId: string;
  readonly email: string;
  readonly senha: string;
};

export type OpcoesDoAutenticadorEmMemoria = {
  readonly contas: ReadonlyArray<ContaEmMemoria>;
  readonly estadoInicial?: EstadoDaSessao;
  readonly falhaAoEntrar?: ErroDeEntrarComEmail;
};

export type AutenticadorEmMemoria = Autenticador & {
  readonly expirarSessao: () => void;
  readonly estadoAtual: () => EstadoDaSessao;
};

type Guarda = { readonly ler: () => EstadoDaSessao; readonly trocar: (estado: EstadoDaSessao) => void };

function criarGuarda(inicial: EstadoDaSessao): Guarda {
  let estado = inicial;
  return {
    ler: () => estado,
    trocar: (novo) => {
      estado = novo;
    },
  };
}

function criarEntrarComEmail(opcoes: OpcoesDoAutenticadorEmMemoria, guarda: Guarda): Autenticador['entrarComEmail'] {
  return (email, senha) => {
    if (opcoes.falhaAoEntrar !== undefined) return Promise.resolve(falha(opcoes.falhaAoEntrar));
    const conta = opcoes.contas.find((candidata) => candidata.email === email && candidata.senha === senha);
    if (conta === undefined) return Promise.resolve(falha({ codigo: 'credenciais_invalidas' }));
    guarda.trocar({ tipo: 'ativa', sessao: { usuarioId: conta.usuarioId } });
    return Promise.resolve(sucesso({ usuarioId: conta.usuarioId }));
  };
}

function criarLerSessao(guarda: Guarda): Autenticador['lerSessao'] {
  return () => {
    const lido = guarda.ler();
    if (lido.tipo === 'expirada') guarda.trocar({ tipo: 'sem_sessao' });
    return Promise.resolve(lido);
  };
}

export function criarAutenticadorEmMemoria(opcoes: OpcoesDoAutenticadorEmMemoria): AutenticadorEmMemoria {
  const guarda = criarGuarda(opcoes.estadoInicial ?? { tipo: 'sem_sessao' });
  const observadores = new Set<() => void>();

  return {
    entrarComEmail: criarEntrarComEmail(opcoes, guarda),
    lerSessao: criarLerSessao(guarda),
    sair: () => {
      guarda.trocar({ tipo: 'sem_sessao' });
      return Promise.resolve();
    },
    observarFimDaSessao: (aoTerminar) => {
      observadores.add(aoTerminar);
      return () => {
        observadores.delete(aoTerminar);
      };
    },
    expirarSessao: () => {
      guarda.trocar({ tipo: 'expirada' });
      observadores.forEach((aoTerminar) => {
        aoTerminar();
      });
    },
    estadoAtual: guarda.ler,
  };
}

export function criarLeitorDePapeisEmMemoria(
  papeisPorUsuario: Readonly<Record<string, ReadonlyArray<PapelNaEquipeMaxima>>>,
  falhaAoLer?: FalhaDeConexao,
): LeitorDePapeisNaEquipeMaxima {
  return {
    lerPapeisAtivos: (usuarioId) =>
      Promise.resolve(falhaAoLer === undefined ? sucesso(papeisPorUsuario[usuarioId] ?? []) : falha(falhaAoLer)),
  };
}

export function criarRelogioFixo(agora: Instante): Relogio {
  return { agora: () => agora };
}

export type PastagemEmMemoria = {
  readonly pastos: ReadonlyArray<PastoDaFazenda>;
  readonly parametros: ReadonlyArray<ParametrosDoPastoNaFazenda>;
  readonly vedacoes: ReadonlyArray<VedacaoDoPasto>;
};

export function criarLeitorDePastagemEmMemoria(
  porFazenda: Readonly<Record<string, PastagemEmMemoria>>,
): LeitorDePastagem {
  return {
    lerPastos: (fazendaId) => Promise.resolve(porFazenda[fazendaId]?.pastos ?? []),
    lerParametrosDosPastos: (fazendaId) => Promise.resolve(porFazenda[fazendaId]?.parametros ?? []),
    lerVedacoes: (fazendaId) => Promise.resolve(porFazenda[fazendaId]?.vedacoes ?? []),
  };
}

export function criarLeitorDePadroesEmMemoria(
  padroes: PadroesVigentes,
  ajustesPorFazenda: Readonly<Record<string, AjusteLocalDaFazenda>>,
): LeitorDePadroes {
  return {
    lerPadroesVigentes: () => Promise.resolve(padroes),
    lerAjusteDaFazenda: (fazendaId) => Promise.resolve(ajustesPorFazenda[fazendaId]),
  };
}

export function criarLeitorDeRebanhoEmMemoria(
  lotesPorFazenda: Readonly<Record<string, ReadonlyArray<LoteAtivo>>>,
): LeitorDeRebanho {
  return { lerLotesAtivos: (fazendaId) => Promise.resolve(lotesPorFazenda[fazendaId] ?? []) };
}

export type DocumentoGuardado<C> = { readonly fazendaId: string; readonly documento: DocumentoVersionado<C> };

export type RepositorioDeDocumentosEmMemoria<C> = RepositorioDeDocumentos<C> & {
  readonly guardados: ReadonlyArray<DocumentoGuardado<C>>;
};

export function criarRepositorioDeDocumentosEmMemoria<C>(): RepositorioDeDocumentosEmMemoria<C> {
  const guardados: DocumentoGuardado<C>[] = [];
  return {
    guardados,
    buscar: (fazendaId) =>
      Promise.resolve(guardados.findLast((guardado) => guardado.fazendaId === fazendaId)?.documento),
    guardar: (fazendaId, documento) => {
      guardados.push({ fazendaId, documento });
      return Promise.resolve();
    },
  };
}
