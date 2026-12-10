import { diaDeTeste, instanteDeTeste } from '@central/dominio/testes';
import type {
  EntregaDoRelatorio,
  EntregaDoRelatorioNova,
  RelatorioDaVisitaNaEntrega,
  VisitaLidaParaEntrega,
  VisitaParaEntrega,
} from '../documento-versionado/entrega.ts';
import type {
  ArquivoDosRelatorios,
  ChaveDaVisitaParaEntrega,
  GeradorDoPdfDoRelatorioDaVisita,
  LeitorDaVisitaParaEntrega,
} from '../documento-versionado/portas.ts';
import { FAZENDA_DA_ENTREGA } from './entregaExemplo.ts';
import { FAZENDA_EXEMPLO } from './fazendaExemplo.ts';

export const VISITA_CONCLUIDA: VisitaParaEntrega = {
  id: '0190f3a2-7c4e-7a10-9b1d-00000000b001',
  fazendaId: FAZENDA_EXEMPLO.id,
  fazenda: FAZENDA_DA_ENTREGA,
  consultor: 'Renata Alves',
  dia: diaDeTeste('2026-12-04'),
  objetivo: 'Visita mensal de dezembro',
  relatorio: 'Cocho da Mata 2 com sobra. Reduzir o mineral do lote B-01.\nRever a cerca do Veredão.',
  roteiro: [
    { item: 'Cochos', resposta: 'atencao', observacao: 'Sobra no cocho da Mata 2' },
    { item: 'Bebedouros', resposta: 'ok', observacao: '' },
    { item: 'Cercas', resposta: 'problema', observacao: 'Cerca caída no Veredão' },
    { item: 'Estoque', resposta: null, observacao: '' },
  ],
  checkoutEm: instanteDeTeste('2026-12-04T19:45:00Z'),
};

export type VisitaGuardadaParaEntrega = {
  readonly chave: ChaveDaVisitaParaEntrega;
  readonly lida: VisitaLidaParaEntrega;
};

export function criarLeitorDaVisitaParaEntregaEmMemoria(
  guardadas: ReadonlyArray<VisitaGuardadaParaEntrega>,
): LeitorDaVisitaParaEntrega {
  return {
    lerVisita: (chave) =>
      Promise.resolve(
        guardadas.find(
          ({ chave: guardada }) => guardada.fazendaId === chave.fazendaId && guardada.visitaId === chave.visitaId,
        )?.lida,
      ),
  };
}

export type GeradorDoPdfDoRelatorioEmMemoria = GeradorDoPdfDoRelatorioDaVisita & {
  readonly relatorios: ReadonlyArray<RelatorioDaVisitaNaEntrega>;
};

export function criarGeradorDoPdfDoRelatorioEmMemoria(): GeradorDoPdfDoRelatorioEmMemoria {
  const relatorios: RelatorioDaVisitaNaEntrega[] = [];
  return {
    relatorios,
    gerar: (relatorio) => {
      relatorios.push(relatorio);
      const texto = `%PDF relatorio ${relatorio.visita.id} v${String(relatorio.numero)} ${relatorio.comentario ?? ''}`;
      return Promise.resolve(new TextEncoder().encode(texto));
    },
  };
}

const PARTES_DO_RESUMO = 8;
const DIGITOS_DA_PARTE = 8;
const BASE_HEXADECIMAL = 16;
const INICIO_DO_FNV = 0x811c9dc5;
const PRIMO_DO_FNV = 0x01000193;

export function resumoDoPdfEmMemoria(pdf: Uint8Array): string {
  return Array.from({ length: PARTES_DO_RESUMO }, (_, semente) => {
    let resumo = (INICIO_DO_FNV ^ semente) >>> 0;
    for (const byte of pdf) resumo = Math.imul(resumo ^ byte, PRIMO_DO_FNV) >>> 0;
    return resumo.toString(BASE_HEXADECIMAL).padStart(DIGITOS_DA_PARTE, '0');
  }).join('');
}

export type ArquivoDosRelatoriosEmMemoria = ArquivoDosRelatorios & {
  readonly registradas: ReadonlyArray<{ readonly entrega: EntregaDoRelatorio; readonly pdf: Uint8Array }>;
};

function registrada(entrega: EntregaDoRelatorioNova, pdf: Uint8Array): EntregaDoRelatorio {
  return {
    id: entrega.id,
    fazendaId: entrega.fazendaId,
    documentoId: entrega.documentoId,
    documentoVersaoId: entrega.documentoVersaoId,
    numero: entrega.numero,
    entreguePor: entrega.entreguePor,
    entregueEm: entrega.entregueEm,
    comentario: entrega.comentario,
    arquivo: {
      caminho: `${entrega.fazendaId}/${entrega.id}.pdf`,
      sha256: resumoDoPdfEmMemoria(pdf),
      bytes: pdf.length,
    },
  };
}

export function criarArquivoDosRelatoriosEmMemoria(): ArquivoDosRelatoriosEmMemoria {
  const registradas: { entrega: EntregaDoRelatorio; pdf: Uint8Array; visitaId: string }[] = [];
  return {
    registradas,
    ultima: (visitaId) =>
      Promise.resolve(registradas.filter((guardada) => guardada.visitaId === visitaId).at(-1)?.entrega),
    resumir: (pdf) => Promise.resolve(resumoDoPdfEmMemoria(pdf)),
    registrar: (entrega, pdf) => {
      const nova = registrada(entrega, pdf);
      registradas.push({ entrega: nova, pdf, visitaId: entrega.visitaId });
      return Promise.resolve(nova);
    },
  };
}
