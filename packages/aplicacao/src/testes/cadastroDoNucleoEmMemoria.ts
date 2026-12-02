import {
  falha,
  sucesso,
  vedacoesSeSobrepoem,
  type ParametrosDaForrageira,
  type ParametrosDeManejo,
  type Resultado,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type {
  CategoriaRevisada,
  LeitorDoPadraoDoPasto,
  LoteParaRevisar,
  ParametrosDoPastoAjustados,
  PastoDoCadastro,
  RepositorioDeCadastroDoNucleo,
  VedacaoDoPasto,
} from '../pastagem/portasDoCadastro.ts';

export type DadosDoCadastroEmMemoria = {
  readonly fazendaId: string;
  readonly pastos: ReadonlyArray<PastoDoCadastro>;
  readonly lotes: ReadonlyArray<LoteParaRevisar>;
};

export type CadastroDoNucleoEmMemoria = RepositorioDeCadastroDoNucleo & {
  readonly parametrosGuardados: () => ReadonlyArray<ParametrosDoPastoAjustados>;
  readonly vedacoesGuardadas: () => ReadonlyArray<VedacaoDoPasto>;
  readonly lote: (loteId: string) => LoteParaRevisar | undefined;
  readonly falharAoAcessar: (falha: FalhaDeConexao) => void;
};

type Acesso = {
  readonly responder: <T>(valor: () => T) => Promise<Resultado<T, FalhaDeConexao>>;
  readonly falharAoAcessar: (falha: FalhaDeConexao) => void;
};

function criarAcesso(): Acesso {
  let programada: FalhaDeConexao | undefined;
  return {
    responder: (valor) => Promise.resolve(programada === undefined ? sucesso(valor()) : falha(programada)),
    falharAoAcessar: (nova) => {
      programada = nova;
    },
  };
}

function criarLeituras(cadastroInicial: DadosDoCadastroEmMemoria, acesso: Acesso, lotes: Map<string, LoteParaRevisar>) {
  const daFazenda = (fazendaId: string) => fazendaId === cadastroInicial.fazendaId;
  return {
    lerPasto: (fazendaId: string, pastoId: string) =>
      acesso.responder(() =>
        daFazenda(fazendaId) ? (cadastroInicial.pastos.find((pasto) => pasto.id === pastoId) ?? null) : null,
      ),
    lerLoteParaRevisar: (fazendaId: string, loteId: string) =>
      acesso.responder(() => (daFazenda(fazendaId) ? (lotes.get(loteId) ?? null) : null)),
  } satisfies Pick<RepositorioDeCadastroDoNucleo, 'lerPasto' | 'lerLoteParaRevisar'>;
}

function guardarEm<T>(acesso: Acesso, guardados: T[]) {
  return (registro: T) =>
    acesso.responder(() => {
      guardados.push(registro);
      return registro;
    });
}

function guardarVedacaoSemSobrepor(acesso: Acesso, vedacoes: VedacaoDoPasto[]) {
  return async (vedacao: VedacaoDoPasto) => {
    const sobreposta = vedacoes.some(
      (registrada) =>
        registrada.fazendaId === vedacao.fazendaId &&
        registrada.pastoId === vedacao.pastoId &&
        vedacoesSeSobrepoem(registrada.vedacao, vedacao.vedacao),
    );
    if (sobreposta) return falha({ codigo: 'vedacao_sobreposta' as const, pastoId: vedacao.pastoId });
    return guardarEm(acesso, vedacoes)(vedacao);
  };
}

export function criarCadastroDoNucleoEmMemoria(cadastroInicial: DadosDoCadastroEmMemoria): CadastroDoNucleoEmMemoria {
  const acesso = criarAcesso();
  const lotes = new Map(cadastroInicial.lotes.map((lote) => [lote.id, lote]));
  const parametros: ParametrosDoPastoAjustados[] = [];
  const vedacoes: VedacaoDoPasto[] = [];
  return {
    ...criarLeituras(cadastroInicial, acesso, lotes),
    guardarParametrosDoPasto: guardarEm(acesso, parametros),
    guardarVedacao: guardarVedacaoSemSobrepor(acesso, vedacoes),
    guardarCategoriaRevisada: (revisada: CategoriaRevisada) =>
      acesso.responder(() => {
        lotes.set(revisada.loteId, {
          id: revisada.loteId,
          categoria: revisada.categoria,
          revisaoDaImportacao: 'fechada',
        });
        return revisada;
      }),
    parametrosGuardados: () => [...parametros],
    vedacoesGuardadas: () => [...vedacoes],
    lote: (loteId) => lotes.get(loteId),
    falharAoAcessar: acesso.falharAoAcessar,
  };
}

export type DadosDoPadraoDoPastoEmMemoria = {
  readonly fazendaId: string;
  readonly manejoDaFazenda: ParametrosDeManejo;
  readonly forrageiras: Readonly<Record<string, ParametrosDaForrageira>>;
};

export function criarLeitorDoPadraoDoPastoEmMemoria(catalogo: DadosDoPadraoDoPastoEmMemoria): LeitorDoPadraoDoPasto {
  return {
    lerPadraoDoPasto: (fazendaId, forrageiraId) => {
      const forrageira = fazendaId === catalogo.fazendaId ? catalogo.forrageiras[forrageiraId] : undefined;
      return Promise.resolve(
        sucesso(forrageira === undefined ? null : { forrageira, manejoDaFazenda: catalogo.manejoDaFazenda }),
      );
    },
  };
}
