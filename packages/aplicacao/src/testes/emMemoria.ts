import {
  falha,
  sucesso,
  type CabecasDaCategoria,
  type CustoPorKg,
  type DocumentoDoPan,
  type Instante,
  type PapelNaEquipeMaxima,
  type Resultado,
  type TipoDePadrao,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type {
  Autenticador,
  ErroDeEntrarComEmail,
  EstadoDaSessao,
  FalhaDeConexao,
  LeitorDePapeisNaEquipeMaxima,
  LeitorDoUsuarioParaAutorizar,
} from '../autorizacao/portas.ts';
import type { GeradorDeId, Relogio } from '../compartilhado/portas.ts';
import {
  REVISAO_DE_PAN_NOVO,
  type CustoDoInsumo,
  type EmbalagemAtiva,
  type FormulaVigente,
  type LeitorDeNutricao,
  type LeitorDePadroesVigentes,
  type LeitorDoRebanhoAtual,
  type LoteDoRebanhoAtual,
  type PanGuardado,
  type RepositorioDoPan,
  type SuplementoDaFazenda,
} from '../nutricao/portas.ts';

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

export function criarRelogioEmMemoria(agora: Instante): Relogio {
  return { agora: () => agora };
}

export function criarGeradorDeIdEmMemoria(prefixo: string): GeradorDeId {
  let proximo = 0;
  return {
    gerar: () => {
      proximo += 1;
      return `${prefixo}-${String(proximo)}`;
    },
  };
}

export type FalhaProgramada = {
  readonly ler: () => FalhaDeConexao | undefined;
  readonly falharAoLer: (falha: FalhaDeConexao) => void;
};

export function criarFalhaProgramada(): FalhaProgramada {
  let programada: FalhaDeConexao | undefined;
  return {
    ler: () => programada,
    falharAoLer: (nova) => {
      programada = nova;
    },
  };
}

export function responder<T>(falhaProgramada: FalhaProgramada, valor: () => T): Promise<Resultado<T, FalhaDeConexao>> {
  const programada = falhaProgramada.ler();
  return Promise.resolve(programada === undefined ? sucesso(valor()) : falha(programada));
}

export type RepositorioDoPanEmMemoria = RepositorioDoPan & {
  readonly documento: (fazendaId: string, ano: number) => DocumentoDoPan | undefined;
  readonly revisao: (fazendaId: string, ano: number) => number;
};

export function criarRepositorioDoPanEmMemoria(): RepositorioDoPanEmMemoria {
  const documentos = new Map<string, PanGuardado>();
  const chave = (fazendaId: string, ano: number) => `${fazendaId}:${String(ano)}`;
  const falhaProgramada = criarFalhaProgramada();
  const revisao = (fazendaId: string, ano: number) =>
    documentos.get(chave(fazendaId, ano))?.revisao ?? REVISAO_DE_PAN_NOVO;
  return {
    ler: (fazendaId, ano) => responder(falhaProgramada, () => documentos.get(chave(fazendaId, ano)) ?? null),
    lerAnosComPan: (fazendaId) =>
      responder(falhaProgramada, () =>
        [...documentos.keys()].flatMap((guardada) => {
          const [daFazenda, ano] = guardada.split(':');
          return daFazenda === fazendaId ? [Number(ano)] : [];
        }),
      ),
    salvar: async (fazendaId, ano, { documento, revisaoEsperada }) => {
      const atual = revisao(fazendaId, ano);
      if (atual !== revisaoEsperada) {
        return falha({ codigo: 'rascunho_desatualizado', revisaoEsperada });
      }
      return responder(falhaProgramada, () => {
        const guardado = { ...documento, revisao: atual + 1 };
        documentos.set(chave(fazendaId, ano), guardado);
        return guardado;
      });
    },
    documento: (fazendaId, ano) => documentos.get(chave(fazendaId, ano)),
    revisao,
  };
}

export type DadosDeNutricaoEmMemoria = {
  readonly suplementos: ReadonlyArray<SuplementoDaFazenda>;
  readonly embalagens: ReadonlyArray<EmbalagemAtiva>;
  readonly formulas: ReadonlyArray<FormulaVigente>;
  readonly custos: ReadonlyArray<CustoDoInsumo>;
};

export type LeitorDeNutricaoEmMemoria = LeitorDeNutricao & {
  readonly trocarCustoDoInsumo: (insumoId: string, custo: CustoPorKg) => void;
  readonly falharAoLer: (falha: FalhaDeConexao) => void;
};

export function criarLeitorDeNutricaoEmMemoria(cadastro: DadosDeNutricaoEmMemoria): LeitorDeNutricaoEmMemoria {
  let custos = cadastro.custos;
  const falhaProgramada = criarFalhaProgramada();
  return {
    lerSuplementos: () => responder(falhaProgramada, () => cadastro.suplementos),
    lerEmbalagensAtivas: () => responder(falhaProgramada, () => cadastro.embalagens),
    lerFormulasVigentes: () => responder(falhaProgramada, () => cadastro.formulas),
    lerCustosDosInsumos: () => responder(falhaProgramada, () => custos),
    trocarCustoDoInsumo: (insumoId, custo) => {
      custos = [...custos.filter((atual) => atual.insumoId !== insumoId), { insumoId, custo }];
    },
    falharAoLer: falhaProgramada.falharAoLer,
  };
}

export type DadosDoRebanhoAtualEmMemoria = {
  readonly cabecas: ReadonlyArray<CabecasDaCategoria>;
  readonly lotesAtivos: ReadonlyArray<LoteDoRebanhoAtual>;
};

export type LeitorDoRebanhoAtualEmMemoria = LeitorDoRebanhoAtual & {
  readonly falharAoLer: (falha: FalhaDeConexao) => void;
};

export function criarLeitorDoRebanhoAtualEmMemoria(
  rebanho: DadosDoRebanhoAtualEmMemoria,
): LeitorDoRebanhoAtualEmMemoria {
  const falhaProgramada = criarFalhaProgramada();
  return {
    lerCabecasPorCategoria: () => responder(falhaProgramada, () => rebanho.cabecas),
    lerLotesAtivos: () => responder(falhaProgramada, () => rebanho.lotesAtivos),
    falharAoLer: falhaProgramada.falharAoLer,
  };
}

export type LeitorDePadroesVigentesEmMemoria = LeitorDePadroesVigentes & {
  readonly falharAoLer: (falha: FalhaDeConexao) => void;
};

export function criarLeitorDePadroesVigentesEmMemoria(
  versoes: Readonly<Record<TipoDePadrao, number>>,
): LeitorDePadroesVigentesEmMemoria {
  const falhaProgramada = criarFalhaProgramada();
  return {
    lerVersaoVigente: (tipo) => responder(falhaProgramada, () => versoes[tipo]),
    falharAoLer: falhaProgramada.falharAoLer,
  };
}

export type LeitorDoUsuarioEmMemoria = LeitorDoUsuarioParaAutorizar & {
  readonly falharAoLer: (falha: FalhaDeConexao) => void;
};

export function criarLeitorDoUsuarioEmMemoria(usuarios: ReadonlyArray<UsuarioParaAutorizar>): LeitorDoUsuarioEmMemoria {
  const falhaProgramada = criarFalhaProgramada();
  return {
    lerUsuario: (usuarioId) =>
      responder(
        falhaProgramada,
        () => usuarios.find((usuario) => usuario.id === usuarioId) ?? { id: usuarioId, vinculos: [], equipeMaxima: [] },
      ),
    falharAoLer: falhaProgramada.falharAoLer,
  };
}
