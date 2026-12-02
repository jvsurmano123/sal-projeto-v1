import type { GeradorDeId } from '../compartilhado/portas.ts';
import type {
  EntregaNova,
  EntregaRegistrada,
  RelatorioDaEntrega,
  VersaoLidaParaEntrega,
} from '../documento-versionado/entrega.ts';
import type {
  ArquivoDeEntregas,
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

export function criarGeradorDeIdEmMemoria(ids: ReadonlyArray<string>): GeradorDeId {
  const restantes = [...ids];
  return {
    novoId: () => {
      const id = restantes.shift();
      if (id === undefined) throw new RangeError('o gerador de id em memória ficou sem ids');
      return id;
    },
  };
}
