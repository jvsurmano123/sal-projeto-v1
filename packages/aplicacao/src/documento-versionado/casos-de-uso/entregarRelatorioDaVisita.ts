import {
  autorizar,
  falha,
  sucesso,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { GeradorDeId, Relogio } from '../../compartilhado/portas.ts';
import type {
  EntregaDoRelatorio,
  ModoDoPedido,
  RelatorioDaVisitaNaEntrega,
  VisitaLidaParaEntrega,
  VisitaParaEntrega,
} from '../entrega.ts';
import type {
  ArquivoDosRelatorios,
  ChaveDaVisitaParaEntrega,
  GeradorDoPdfDoRelatorioDaVisita,
  LeitorDaVisitaParaEntrega,
} from '../portas.ts';

export type ComandoDeEntregarRelatorioDaVisita = {
  readonly usuario: UsuarioParaAutorizar;
  readonly visita: ChaveDaVisitaParaEntrega;
  readonly comentario: string | null;
} & ModoDoPedido;

export type ErroDeEntregarRelatorioDaVisita =
  | RecusaNaFazenda
  | { readonly codigo: 'visita_inexistente'; readonly visitaId: string }
  | { readonly codigo: 'visita_sem_checkout'; readonly visitaId: string };

export type RelatorioDaVisitaEntregue =
  | { readonly modo: 'previa'; readonly pdf: Uint8Array }
  | { readonly modo: 'entrega'; readonly entrega: EntregaDoRelatorio };

export type DependenciasDeEntregarRelatorioDaVisita = {
  readonly visitas: LeitorDaVisitaParaEntrega;
  readonly pdf: GeradorDoPdfDoRelatorioDaVisita;
  readonly relatorios: ArquivoDosRelatorios;
  readonly ids: GeradorDeId;
  readonly relogio: Relogio;
};

type Decisao = Promise<Resultado<RelatorioDaVisitaEntregue, ErroDeEntregarRelatorioDaVisita>>;

function exigirConcluida(
  lida: VisitaLidaParaEntrega | undefined,
  visitaId: string,
): Resultado<VisitaParaEntrega, ErroDeEntregarRelatorioDaVisita> {
  if (lida === undefined) return falha({ codigo: 'visita_inexistente', visitaId });
  if (lida.situacao === 'sem_checkout') return falha({ codigo: 'visita_sem_checkout', visitaId });
  return sucesso(lida.visita);
}

type PedidoDoPdf = Omit<RelatorioDaVisitaNaEntrega, 'geradoEm'>;

function gerarPdf(dependencias: DependenciasDeEntregarRelatorioDaVisita, pedido: PedidoDoPdf): Promise<Uint8Array> {
  return dependencias.pdf.gerar({ ...pedido, geradoEm: pedido.visita.checkoutEm });
}

async function mesmoRelatorio(
  dependencias: DependenciasDeEntregarRelatorioDaVisita,
  ultima: EntregaDoRelatorio,
  pedido: Omit<PedidoDoPdf, 'numero'>,
): Promise<boolean> {
  if (ultima.comentario !== pedido.comentario) return false;
  const repetido = await gerarPdf(dependencias, { ...pedido, numero: ultima.numero });
  return (await dependencias.relatorios.resumir(repetido)) === ultima.arquivo.sha256;
}

async function entregaRepetida(
  dependencias: DependenciasDeEntregarRelatorioDaVisita,
  ultima: EntregaDoRelatorio | undefined,
  pedido: Omit<PedidoDoPdf, 'numero'> & { readonly entregaId: string },
): Promise<EntregaDoRelatorio | undefined> {
  if (ultima === undefined) return undefined;
  if (ultima.id === pedido.entregaId) return ultima;
  const mesmo = await mesmoRelatorio(dependencias, ultima, { visita: pedido.visita, comentario: pedido.comentario });
  return mesmo ? ultima : undefined;
}

function proximaVersao(ultima: EntregaDoRelatorio | undefined, ids: GeradorDeId) {
  if (ultima === undefined) return { numero: 1, documentoId: ids.gerar() };
  return { numero: ultima.numero + 1, documentoId: ultima.documentoId };
}

async function registrarEntrega(
  dependencias: DependenciasDeEntregarRelatorioDaVisita,
  comando: ComandoDeEntregarRelatorioDaVisita & { readonly modo: 'entrega' },
  visita: VisitaParaEntrega,
): Decisao {
  const { comentario } = comando;
  const ultima = await dependencias.relatorios.ultima(visita.id);
  const repetida = await entregaRepetida(dependencias, ultima, { entregaId: comando.entregaId, visita, comentario });
  if (repetida !== undefined) return sucesso({ modo: 'entrega', entrega: repetida });
  const { numero, documentoId } = proximaVersao(ultima, dependencias.ids);
  const pdf = await gerarPdf(dependencias, { visita, numero, comentario });
  const entrega = await dependencias.relatorios.registrar(
    {
      id: comando.entregaId,
      fazendaId: visita.fazendaId,
      visitaId: visita.id,
      documentoId,
      documentoVersaoId: dependencias.ids.gerar(),
      numero,
      entreguePor: comando.usuario.id,
      entregueEm: dependencias.relogio.agora(),
      comentario,
    },
    pdf,
  );
  return sucesso({ modo: 'entrega', entrega });
}

export function criarEntregarRelatorioDaVisita(dependencias: DependenciasDeEntregarRelatorioDaVisita) {
  return async function entregarRelatorioDaVisita(comando: ComandoDeEntregarRelatorioDaVisita): Decisao {
    const { usuario, visita: chave } = comando;
    const autorizacao = autorizar(usuario, { tipo: 'visitar_fazenda' }, { id: chave.fazendaId });
    if (!autorizacao.ok) return autorizacao;
    const concluida = exigirConcluida(await dependencias.visitas.lerVisita(chave), chave.visitaId);
    if (!concluida.ok) return concluida;
    if (comando.modo === 'entrega') return registrarEntrega(dependencias, comando, concluida.valor);
    const visita = concluida.valor;
    const ultima = await dependencias.relatorios.ultima(visita.id);
    const numero = ultima === undefined ? 1 : ultima.numero + 1;
    const pdf = await gerarPdf(dependencias, { visita, numero, comentario: comando.comentario });
    return sucesso({ modo: 'previa', pdf });
  };
}
