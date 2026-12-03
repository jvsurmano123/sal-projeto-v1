import { falha, sucesso, type Instante, type Resultado } from '@central/dominio';
import { diaDeTeste, instanteDeTeste } from '@central/dominio/testes';
import type { GeradorDeId } from '../compartilhado/portas.ts';
import type {
  EntregaNova,
  FalhaDaEntrega,
  PedidoComComentario,
  PedidoDeEntregaComChave,
  ResumoParaEntrega,
  EntregaRegistrada,
  RelatorioDaEntrega,
  VersaoLidaParaEntrega,
} from '../documento-versionado/entrega.ts';
import type {
  ArquivoDeEntregas,
  CanalDaEntrega,
  ChaveDaVersaoParaEntrega,
  GeradorDoPdfDaEntrega,
  LeitorDaVersaoParaEntrega,
} from '../documento-versionado/portas.ts';

export type VersaoGuardadaParaEntrega = {
  readonly chave: ChaveDaVersaoParaEntrega;
  readonly lida: VersaoLidaParaEntrega;
};

export function criarLeitorDaVersaoParaEntregaEmMemoria(
  guardadas: ReadonlyArray<VersaoGuardadaParaEntrega>,
): LeitorDaVersaoParaEntrega {
  return {
    lerVersao: (chave) =>
      Promise.resolve(
        guardadas.find(
          ({ chave: guardada }) =>
            guardada.fazendaId === chave.fazendaId &&
            guardada.tipo === chave.tipo &&
            guardada.ano === chave.ano &&
            guardada.numero === chave.numero,
        )?.lida,
      ),
  };
}

export type GeradorDoPdfEmMemoria = GeradorDoPdfDaEntrega & {
  readonly relatorios: ReadonlyArray<RelatorioDaEntrega>;
};

export function criarGeradorDoPdfEmMemoria(): GeradorDoPdfEmMemoria {
  const relatorios: RelatorioDaEntrega[] = [];
  return {
    relatorios,
    gerar: (relatorio) => {
      relatorios.push(relatorio);
      return Promise.resolve(new TextEncoder().encode(`%PDF versao ${String(relatorio.versao.numero)}`));
    },
  };
}

export type ArquivoDeEntregasEmMemoria = ArquivoDeEntregas & {
  readonly registradas: ReadonlyArray<{ readonly entrega: EntregaRegistrada; readonly pdf: Uint8Array }>;
};

const DIGITOS_DO_SHA256 = 64;
const SHA256_EM_MEMORIA = '0'.repeat(DIGITOS_DO_SHA256);

export function criarArquivoDeEntregasEmMemoria(): ArquivoDeEntregasEmMemoria {
  const registradas: { entrega: EntregaRegistrada; pdf: Uint8Array }[] = [];
  return {
    registradas,
    buscar: ({ fazendaId, id }) =>
      Promise.resolve(registradas.find(({ entrega }) => entrega.id === id && entrega.fazendaId === fazendaId)?.entrega),
    registrar: (entrega: EntregaNova, pdf) => {
      const registrada: EntregaRegistrada = {
        ...entrega,
        arquivo: { caminho: `${entrega.fazendaId}/${entrega.id}.pdf`, sha256: SHA256_EM_MEMORIA, bytes: pdf.length },
      };
      registradas.push({ entrega: registrada, pdf });
      return Promise.resolve(registrada);
    },
  };
}

export function criarGeradorDeIdsFixosEmMemoria(ids: ReadonlyArray<string>): GeradorDeId {
  const restantes = [...ids];
  return {
    gerar: () => {
      const id = restantes.shift();
      if (id === undefined) throw new RangeError('o gerador de id em memória ficou sem ids');
      return id;
    },
  };
}

export type FalhasDoCanalEmMemoria = Partial<Readonly<Record<keyof CanalDaEntrega, FalhaDaEntrega>>>;

export type CanalDaEntregaEmMemoria = CanalDaEntrega & {
  readonly previas: ReadonlyArray<PedidoComComentario>;
  readonly entregas: ReadonlyArray<PedidoDeEntregaComChave>;
  readonly baixados: ReadonlyArray<string>;
};

export const PDF_EM_MEMORIA = new TextEncoder().encode('%PDF-1.7 prévia em memória');

export const RESUMO_EM_MEMORIA: ResumoParaEntrega = {
  cliente: 'Agropecuária Exemplo',
  fazenda: 'Fazenda Exemplo',
  publicadaPor: 'Renata Alves',
  publicadaEm: diaDeTeste('2026-12-01'),
};

function respostaOuFalha<T>(erro: FalhaDaEntrega | undefined, valor: T): Promise<Resultado<T, FalhaDaEntrega>> {
  return Promise.resolve(erro === undefined ? sucesso(valor) : falha(erro));
}

export function criarCanalDaEntregaEmMemoria(
  falhas: FalhasDoCanalEmMemoria = {},
  entregueEm: Instante = instanteDeTeste('2026-12-02T15:00:00Z'),
): CanalDaEntregaEmMemoria {
  const previas: PedidoComComentario[] = [];
  const entregas: PedidoDeEntregaComChave[] = [];
  const baixados: string[] = [];
  return {
    previas,
    entregas,
    baixados,
    resumir: () => respostaOuFalha(falhas.resumir, RESUMO_EM_MEMORIA),
    verPrevia: (pedido) => {
      previas.push(pedido);
      return respostaOuFalha(falhas.verPrevia, PDF_EM_MEMORIA);
    },
    entregar: (pedido) => {
      entregas.push(pedido);
      const caminho = `${pedido.fazendaId}/${pedido.entregaId}.pdf`;
      return respostaOuFalha(falhas.entregar, { entregaId: pedido.entregaId, caminho, entregueEm });
    },
    baixar: (caminho) => {
      baixados.push(caminho);
      return respostaOuFalha(falhas.baixar, PDF_EM_MEMORIA);
    },
  };
}
