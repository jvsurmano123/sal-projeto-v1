import { ErroInterno, falha, sucesso, type Resultado } from '@central/dominio';
import { fracaoDeTeste } from '@central/dominio/testes';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type {
  CochosDoPasto,
  FazendaDaPastagem,
  LeitorDePastagem,
  LeitorDoCadastroDaPastagem,
  NomeNaPastagem,
  ParametrosDoPastoNaFazenda,
  PastoDaFazenda,
  VedacaoNaLotacao,
} from '../pastagem/portas.ts';
import type {
  InativacaoDePastos,
  ParametrosDoPastoAjustados,
  PastoGuardado,
  RepositorioDeCadastroDoNucleo,
  RepositorioDePastos,
  VedacaoDoPasto,
} from '../pastagem/portasDoCadastro.ts';
import type { PastagemEmMemoria } from './lotacaoEmMemoria.ts';

export type CadastroDaPastagemEmMemoria = {
  readonly fazenda: FazendaDaPastagem;
  readonly retiros: ReadonlyArray<NomeNaPastagem>;
  readonly forrageiras: ReadonlyArray<NomeNaPastagem>;
  readonly cochos?: ReadonlyArray<CochosDoPasto>;
};

export function criarLeitorDoCadastroDaPastagemEmMemoria(
  cadastro: CadastroDaPastagemEmMemoria,
): LeitorDoCadastroDaPastagem {
  const daFazenda = (fazendaId: string) => fazendaId === cadastro.fazenda.id;
  return {
    lerFazenda: (fazendaId) => Promise.resolve(daFazenda(fazendaId) ? cadastro.fazenda : undefined),
    lerRetiros: (fazendaId) => Promise.resolve(daFazenda(fazendaId) ? cadastro.retiros : []),
    lerForrageiras: () => Promise.resolve(cadastro.forrageiras),
    lerCochos: (fazendaId) => Promise.resolve(daFazenda(fazendaId) ? (cadastro.cochos ?? []) : []),
  };
}

export type PastagemEditavelEmMemoria = LeitorDePastagem &
  Pick<RepositorioDeCadastroDoNucleo, 'lerPasto' | 'guardarParametrosDoPasto' | 'guardarVedacao'> &
  RepositorioDePastos & {
    readonly vedacoesGuardadas: () => ReadonlyArray<VedacaoDoPasto>;
    readonly falharAoAcessar: (falha: FalhaDeConexao) => void;
  };

type Estado = {
  readonly fazendaId: string;
  readonly inicial: PastagemEmMemoria;
  readonly pastos: Map<string, PastoDaFazenda>;
  readonly parametros: Map<string, ParametrosDoPastoNaFazenda>;
  readonly vedacoes: VedacaoDoPasto[];
  readonly falhas: FalhaDeConexao[];
};

function responder<T>(estado: Estado, valor: () => T): Promise<Resultado<T, FalhaDeConexao>> {
  const programada = estado.falhas.at(-1);
  return Promise.resolve(programada === undefined ? sucesso(valor()) : falha(programada));
}

function ler<T>(estado: Estado, fazendaId: string, valor: () => ReadonlyArray<T>): Promise<ReadonlyArray<T>> {
  const programada = estado.falhas.at(-1);
  if (programada !== undefined) return Promise.reject(new ErroInterno(`leitura falhou: ${programada.codigo}`));
  return Promise.resolve(fazendaId === estado.fazendaId ? valor() : []);
}

function parametrosAjustados(estado: Estado, ajustados: ParametrosDoPastoAjustados): ParametrosDoPastoNaFazenda {
  const anterior = estado.parametros.get(ajustados.pastoId);
  const novo = {
    pastoId: ajustados.pastoId,
    forrageiraId: ajustados.forrageiraId,
    fracaoDeAreaEfetiva: ajustados.fracaoDaAreaEfetiva,
    fracaoDeProducaoEfetiva: anterior?.fracaoDeProducaoEfetiva ?? fracaoDeTeste(1),
  };
  return ajustados.ajuste === null ? novo : { ...novo, ajuste: ajustados.ajuste };
}

function vedacoesNaLotacao(estado: Estado): ReadonlyArray<VedacaoNaLotacao> {
  return [...estado.inicial.vedacoes, ...estado.vedacoes.map(({ pastoId, vedacao }) => ({ pastoId, vedacao }))];
}

function criarLeitorDaPastagem(estado: Estado): LeitorDePastagem {
  return {
    lerPastos: (fazendaId) => ler(estado, fazendaId, () => [...estado.pastos.values()]),
    lerParametrosDosPastos: (fazendaId) => ler(estado, fazendaId, () => [...estado.parametros.values()]),
    lerVedacoes: (fazendaId) => ler(estado, fazendaId, () => vedacoesNaLotacao(estado)),
  };
}

function criarCadastro(estado: Estado) {
  return {
    lerPasto: (fazendaId: string, pastoId: string) =>
      responder(estado, () => {
        const pasto = estado.pastos.get(pastoId);
        if (fazendaId !== estado.fazendaId || pasto === undefined) return null;
        const parametros = estado.parametros.get(pastoId);
        return {
          id: pastoId,
          areaFormada: pasto.areaFormada,
          fracaoDeProducaoEfetiva: parametros?.fracaoDeProducaoEfetiva ?? fracaoDeTeste(1),
        };
      }),
    guardarParametrosDoPasto: (ajustados: ParametrosDoPastoAjustados) =>
      responder(estado, () => {
        estado.parametros.set(ajustados.pastoId, parametrosAjustados(estado, ajustados));
        return ajustados;
      }),
    guardarVedacao: (vedacao: VedacaoDoPasto) =>
      responder(estado, () => {
        estado.vedacoes.push(vedacao);
        return vedacao;
      }),
  } satisfies Pick<RepositorioDeCadastroDoNucleo, 'lerPasto' | 'guardarParametrosDoPasto' | 'guardarVedacao'>;
}

function criarRepositorioDePastos(estado: Estado): RepositorioDePastos {
  return {
    guardarPasto: (pasto: PastoGuardado) =>
      responder(estado, () => {
        const { pastoId, nome, retiroId, areaFormada } = pasto;
        estado.pastos.set(pastoId, { pastoId, nome, retiroId, areaFormada });
        return pasto;
      }),
    inativarPastos: (inativacao: InativacaoDePastos) =>
      responder(estado, () => {
        for (const pastoId of inativacao.pastoIds) {
          estado.pastos.delete(pastoId);
        }
        return inativacao;
      }),
  };
}

export function criarPastagemEditavelEmMemoria(
  fazendaId: string,
  inicial: PastagemEmMemoria,
): PastagemEditavelEmMemoria {
  const estado: Estado = {
    fazendaId,
    inicial,
    pastos: new Map(inicial.pastos.map((pasto) => [pasto.pastoId, pasto])),
    parametros: new Map(inicial.parametros.map((parametros) => [parametros.pastoId, parametros])),
    vedacoes: [],
    falhas: [],
  };
  return {
    ...criarLeitorDaPastagem(estado),
    ...criarCadastro(estado),
    ...criarRepositorioDePastos(estado),
    vedacoesGuardadas: () => [...estado.vedacoes],
    falharAoAcessar: (programada) => {
      estado.falhas.push(programada);
    },
  };
}
