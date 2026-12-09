import { esquemaDePublicarDocumento, type DocumentoPublicado, type PublicarDocumento } from '@central/contratos';
import {
  autorizar,
  ErroInterno,
  falha,
  sucesso,
  versaoVigente,
  type AcaoNaFazenda,
  type DocumentoVersionado,
  type Resultado,
} from '@central/dominio';
import {
  abrirPedidoNaFazenda,
  type PedidoNaFazenda,
  type ServidorDosDocumentosDoNucleo,
  type VersaoVigenteDoDocumento,
} from '../_compartilhado/documentosDoNucleo.ts';
import { comErrosDaGravacao, VERSAO_DESATUALIZADA } from '../_compartilhado/errosDaGravacao.ts';
import { falhaDoCasoDeUso, type ErroDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { ContextoDaRequisicao, DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import { falhaNaFuncao, type FalhaNaFuncao } from '../_compartilhado/resposta.ts';

type Publicado = Resultado<DocumentoVersionado<unknown>, ErroDoCasoDeUso>;

const ACAO_DE_PUBLICAR: Readonly<Record<PublicarDocumento['tipo'], AcaoNaFazenda>> = {
  carga_suporte: { tipo: 'publicar_lotacao' },
  planejamento_alimentar: { tipo: 'publicar_planejamento_forrageiro' },
  pan: { tipo: 'publicar_pan' },
  calendario_sanitario: { tipo: 'publicar_calendario_sanitario' },
  tratos: { tipo: 'publicar_tratos' },
};

function anoDoDocumento(entrada: PublicarDocumento): number | null {
  return entrada.tipo === 'carga_suporte' ? null : entrada.ano;
}

function publicarNoCasoDeUso(
  { autor: usuario, fazenda, casosDeUso }: PedidoNaFazenda,
  entrada: PublicarDocumento,
): Promise<Publicado> {
  if (entrada.tipo === 'carga_suporte') return casosDeUso.publicarLotacao({ usuario, fazenda });
  if (entrada.tipo === 'planejamento_alimentar') {
    return casosDeUso.publicarPlanejamentoForrageiro({ usuario, fazenda, ano: entrada.ano });
  }
  const comando = { usuario, fazendaId: fazenda.id, ano: entrada.ano, fusoDaFazenda: fazenda.fuso };
  switch (entrada.tipo) {
    case 'pan':
      return casosDeUso.publicarPan(comando);
    case 'calendario_sanitario':
      return casosDeUso.publicarCalendarioSanitario(comando);
    case 'tratos':
      return casosDeUso.publicarTratos(comando);
  }
}

function respostaDaPublicacao(
  tipo: PublicarDocumento['tipo'],
  publicado: Publicado,
): Resultado<DocumentoPublicado, FalhaNaFuncao> {
  if (!publicado.ok) return falha(falhaDoCasoDeUso(publicado.erro));
  const vigente = versaoVigente(publicado.valor);
  if (vigente === undefined) throw new ErroInterno(`publicação de ${tipo} sem versão vigente`);
  return sucesso({ tipo, versao: vigente.numero, vigenteDesde: vigente.vigenteDesde });
}

function ehRepeticaoDaMesmaPublicacao(
  entrada: PublicarDocumento,
  vigente: VersaoVigenteDoDocumento,
  usuarioId: string,
): boolean {
  const proxima = (entrada.versaoEsperada ?? 0) + 1;
  return vigente.numero === proxima && vigente.publicadoPor === usuarioId && !vigente.temRascunho;
}

function conferirVersaoVigente(
  entrada: PublicarDocumento,
  vigente: VersaoVigenteDoDocumento | null,
  usuarioId: string,
): 'publicar' | Resultado<DocumentoPublicado, FalhaNaFuncao> {
  if ((vigente?.numero ?? null) === entrada.versaoEsperada) return 'publicar';
  if (vigente !== null && ehRepeticaoDaMesmaPublicacao(entrada, vigente, usuarioId)) {
    return sucesso({ tipo: entrada.tipo, versao: vigente.numero, vigenteDesde: vigente.vigenteDesde });
  }
  return falha(falhaNaFuncao('conflito_de_versao', VERSAO_DESATUALIZADA));
}

async function recalcularDepoisDaPublicacao(
  servidor: ServidorDosDocumentosDoNucleo,
  fazendaId: string,
  log: ContextoDaRequisicao['log'],
): Promise<void> {
  const recalculado = await servidor.recalcularDerivados(fazendaId);
  if (!recalculado.ok) {
    log.com({ fazendaId }).avisar(`o recálculo dos derivados falhou: ${recalculado.erro.codigo}`);
  }
}

async function concluirPublicacao({
  servidor,
  entrada,
  publicado,
  log,
}: {
  readonly servidor: ServidorDosDocumentosDoNucleo;
  readonly entrada: PublicarDocumento;
  readonly publicado: Resultado<DocumentoPublicado, FalhaNaFuncao>;
  readonly log: ContextoDaRequisicao['log'];
}): Promise<Resultado<DocumentoPublicado, FalhaNaFuncao>> {
  if (!publicado.ok) return publicado;
  log
    .com({ fazendaId: entrada.fazendaId })
    .informar(`${entrada.tipo} publicado na versão ${String(publicado.valor.versao)}`);
  await recalcularDepoisDaPublicacao(servidor, entrada.fazendaId, log);
  return publicado;
}

export function definirPublicarDocumento(
  servidor: ServidorDosDocumentosDoNucleo,
): DefinicaoDaFuncao<PublicarDocumento, DocumentoPublicado> {
  return {
    nome: 'publicar-documento',
    entrada: esquemaDePublicarDocumento,
    executar: async (entrada, { usuario, log }) => {
      const pedido = await abrirPedidoNaFazenda(servidor, usuario.id, entrada.fazendaId);
      if (!pedido.ok) return pedido;
      const autorizado = autorizar(pedido.valor.autor, ACAO_DE_PUBLICAR[entrada.tipo], pedido.valor.fazenda);
      if (!autorizado.ok) return falha(falhaDoCasoDeUso(autorizado.erro));
      const vigente = await servidor.lerVersaoVigente({
        tipo: entrada.tipo,
        fazendaId: entrada.fazendaId,
        ano: anoDoDocumento(entrada),
      });
      const antes = conferirVersaoVigente(entrada, vigente, usuario.id);
      if (antes !== 'publicar') return antes;
      const publicado = await comErrosDaGravacao(async () =>
        respostaDaPublicacao(entrada.tipo, await publicarNoCasoDeUso(pedido.valor, entrada)),
      );
      return concluirPublicacao({ servidor, entrada, publicado, log });
    },
  };
}
