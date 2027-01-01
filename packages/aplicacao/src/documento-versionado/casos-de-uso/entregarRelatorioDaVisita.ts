import {
  autorizar,
  conferirEntregaDoRelatorio,
  congelarRelatorio,
  falha,
  marcaDaConferencia,
  montarRelatorio,
  novidadeDepoisDaEntrega,
  paraDiaDaFazenda,
  paraInstante,
  podeEntregarORelatorio,
  relatorioParaOCliente,
  sucesso,
  type Instante,
  type RecusaNaFazenda,
  type RelatorioLido,
  type RelatorioMontado,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { GeradorDeId, Relogio } from '../../compartilhado/portas.ts';
import { dimensaoDoJpeg } from '../dimensaoDoJpeg.ts';
import type { EntregaDoRelatorio, FontesDaEntrega, FotoAberta, ModoDoPedido } from '../entrega.ts';
import type {
  ArquivoDosRelatoriosMontados,
  ChaveDaVisitaParaEntrega,
  EntregaDesatualizada,
  FotosDoRelatorio,
  GeradorDoPdfDoRelatorioMontado,
  LeitorDasFontesDoRelatorio,
} from '../portas.ts';

export const MAXIMO_DE_BYTES_DO_RELATORIO = 10_485_760;

export type ComandoDeEntregarRelatorioDaVisita = {
  readonly usuario: UsuarioParaAutorizar;
  readonly visita: ChaveDaVisitaParaEntrega;
  readonly comentario: string | null;
  readonly conferido?: string;
} & ModoDoPedido;

export type ErroDeEntregarRelatorioDaVisita =
  | RecusaNaFazenda
  | EntregaDesatualizada
  | { readonly codigo: 'visita_inexistente'; readonly visitaId: string }
  | { readonly codigo: 'visita_sem_checkout'; readonly visitaId: string }
  | { readonly codigo: 'resumo_obrigatorio' }
  | { readonly codigo: 'relatorio_mudou' }
  | { readonly codigo: 'foto_indisponivel'; readonly campo: string }
  | { readonly codigo: 'fotos_sem_reducao' }
  | { readonly codigo: 'relatorio_grande_demais' };

export type RelatorioDaVisitaEntregue =
  | { readonly modo: 'previa'; readonly pdf: Uint8Array }
  | { readonly modo: 'entrega'; readonly entrega: EntregaDoRelatorio };

export type DependenciasDeEntregarRelatorioDaVisita = {
  readonly fontes: LeitorDasFontesDoRelatorio;
  readonly fotos: FotosDoRelatorio;
  readonly pdf: GeradorDoPdfDoRelatorioMontado;
  readonly relatorios: ArquivoDosRelatoriosMontados;
  readonly ids: GeradorDeId;
  readonly relogio: Relogio;
};

type Falhou = ErroDeEntregarRelatorioDaVisita;
type Decisao = Promise<Resultado<RelatorioDaVisitaEntregue, Falhou>>;

type VisitaMontada = FontesDaEntrega & {
  readonly montado: RelatorioMontado;
  readonly concluidaEm: Instante;
  readonly agora: Instante;
};

type PedidoDoPdf = VisitaMontada & { readonly numero: number; readonly comentario: string | null };

function autorizarPedido({
  modo,
  usuario,
  visita,
}: ComandoDeEntregarRelatorioDaVisita): Resultado<unknown, RecusaNaFazenda> {
  return modo === 'entrega'
    ? podeEntregarORelatorio(usuario, visita.fazendaId)
    : autorizar(usuario, { tipo: 'visitar_fazenda' }, { id: visita.fazendaId });
}

async function montarVisita(
  { fontes, relogio }: DependenciasDeEntregarRelatorioDaVisita,
  chave: ChaveDaVisitaParaEntrega,
): Promise<Resultado<VisitaMontada, Falhou>> {
  const { fazendaId, visitaId } = chave;
  const lidas = await fontes.lerFontes(chave);
  if (lidas?.lido.fontes.visita.fazendaId !== fazendaId) return falha({ codigo: 'visita_inexistente', visitaId });
  const { visita } = lidas.lido.fontes;
  if (visita.situacao !== 'concluida' || visita.checkoutEm === null)
    return falha({ codigo: 'visita_sem_checkout', visitaId });
  const agora = relogio.agora();
  const hoje = paraDiaDaFazenda(agora, lidas.fazenda.fuso);
  const montado = montarRelatorio({ ...lidas.lido.fontes, hoje });
  return sucesso({ ...lidas, montado, agora, concluidaEm: paraInstante(Date.parse(visita.checkoutEm)) });
}

function fotosQueVao({ vimos }: Pick<RelatorioMontado, 'vimos'>) {
  return vimos.flatMap((item) => item.fotos.filter(({ vai }) => vai).map(({ id, caminho }) => ({ id, caminho })));
}

async function abrirFotos(
  { fotos }: DependenciasDeEntregarRelatorioDaVisita,
  { montado }: VisitaMontada,
): Promise<Resultado<ReadonlyArray<FotoAberta>, Falhou>> {
  const pedidas = fotosQueVao(montado);
  const abertas = pedidas.length === 0 ? [] : await fotos.abrir(montado, pedidas);
  const falta = pedidas.find(({ id }) => !abertas.some((foto) => foto.id === id && dimensaoDoJpeg(foto.jpeg) !== null));
  return falta === undefined ? sucesso(abertas) : falha({ codigo: 'foto_indisponivel', campo: falta.id });
}

async function gerarPdf(
  dependencias: DependenciasDeEntregarRelatorioDaVisita,
  pedido: PedidoDoPdf,
): Promise<Resultado<Uint8Array, Falhou>> {
  const abertas = await abrirFotos(dependencias, pedido);
  if (!abertas.ok) return abertas;
  const pdf = await dependencias.pdf.gerar({
    relatorio: relatorioParaOCliente(pedido.montado),
    fazenda: pedido.fazenda,
    concluidaEm: pedido.concluidaEm,
    numero: pedido.numero,
    geradoEm: pedido.agora,
    comentario: pedido.comentario,
    fotos: abertas.valor.map(({ id, jpeg }) => ({ id, jpeg })),
  });
  if (pdf.length <= MAXIMO_DE_BYTES_DO_RELATORIO) return sucesso(pdf);
  const semReducao = abertas.valor.some(({ origem }) => origem === 'original');
  return falha({ codigo: semReducao ? 'fotos_sem_reducao' : 'relatorio_grande_demais' });
}

type Repeticao = {
  readonly ultima: EntregaDoRelatorio | undefined;
  readonly lido: RelatorioLido;
  readonly montado: RelatorioMontado;
  readonly entregaId: string;
  readonly comentario: string | null;
};

function entregaRepetida({ ultima, lido, montado, entregaId, comentario }: Repeticao): EntregaDoRelatorio | undefined {
  if (ultima === undefined || ultima.id === entregaId) return ultima;
  const congelada = lido.entregas.find((entrega) => entrega.entregaId === ultima.id);
  if (congelada === undefined || congelada.relatorio === null || ultima.comentario !== comentario) return undefined;
  return novidadeDepoisDaEntrega(congelada, montado) === null ? ultima : undefined;
}

function proximaVersao(ultima: EntregaDoRelatorio | undefined, ids: GeradorDeId) {
  if (ultima === undefined) return { numero: 1, documentoId: ids.gerar() };
  return { numero: ultima.numero + 1, documentoId: ultima.documentoId };
}

type PedidoDeEntrega = ComandoDeEntregarRelatorioDaVisita & { readonly modo: 'entrega' };

async function registrarEntrega(
  dependencias: DependenciasDeEntregarRelatorioDaVisita,
  comando: PedidoDeEntrega,
  { pedido, documentoId }: { readonly pedido: PedidoDoPdf; readonly documentoId: string },
): Decisao {
  const pdf = await gerarPdf(dependencias, pedido);
  if (!pdf.ok) return pdf;
  const entrega = await dependencias.relatorios.registrar(
    {
      id: comando.entregaId,
      fazendaId: pedido.montado.fazendaId,
      visitaId: pedido.montado.visitaId,
      documentoId,
      documentoVersaoId: dependencias.ids.gerar(),
      numero: pedido.numero,
      entreguePor: comando.usuario.id,
      entregueEm: pedido.agora,
      comentario: comando.comentario,
      relatorio: congelarRelatorio(pedido.montado),
    },
    pdf.valor,
  );
  return entrega.ok ? sucesso({ modo: 'entrega', entrega: entrega.valor }) : entrega;
}

async function entregar(
  dependencias: DependenciasDeEntregarRelatorioDaVisita,
  comando: PedidoDeEntrega,
  visita: VisitaMontada,
): Decisao {
  const { montado, lido } = visita;
  const { entregaId, comentario, usuario, conferido } = comando;
  const ultima = await dependencias.relatorios.ultima(montado.visitaId);
  const repetida = entregaRepetida({ ultima, lido, montado, entregaId, comentario });
  if (repetida !== undefined) return sucesso({ modo: 'entrega', entrega: repetida });
  const conferida = conferirEntregaDoRelatorio(usuario, lido.fontes.visita, montado);
  if (!conferida.ok)
    return conferida.erro.codigo === 'visita_sem_checkout'
      ? falha({ codigo: 'visita_sem_checkout', visitaId: montado.visitaId })
      : falha(conferida.erro);
  if (conferido !== undefined && conferido !== marcaDaConferencia(montado)) return falha({ codigo: 'relatorio_mudou' });
  const { numero, documentoId } = proximaVersao(ultima, dependencias.ids);
  return registrarEntrega(dependencias, comando, { pedido: { ...visita, numero, comentario }, documentoId });
}

export function criarEntregarRelatorioDaVisita(dependencias: DependenciasDeEntregarRelatorioDaVisita) {
  return async function entregarRelatorioDaVisita(comando: ComandoDeEntregarRelatorioDaVisita): Decisao {
    const autorizacao = autorizarPedido(comando);
    if (!autorizacao.ok) return autorizacao;
    const montada = await montarVisita(dependencias, comando.visita);
    if (!montada.ok) return montada;
    if (comando.modo === 'entrega') return entregar(dependencias, comando, montada.valor);
    const ultima = await dependencias.relatorios.ultima(montada.valor.montado.visitaId);
    const numero = ultima === undefined ? 1 : ultima.numero + 1;
    const pdf = await gerarPdf(dependencias, { ...montada.valor, numero, comentario: comando.comentario });
    return pdf.ok ? sucesso({ modo: 'previa', pdf: pdf.valor }) : pdf;
  };
}
