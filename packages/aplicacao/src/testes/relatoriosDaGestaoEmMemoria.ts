import {
  conferirEntregaDoRelatorio,
  congelarRelatorio,
  decidirRelatorio,
  falha,
  marcaDaConferencia,
  montarPreparo,
  montarRelatorio,
  novidadeDepoisDaEntrega,
  podeIrNoRelatorio,
  roteiroDaVisita,
  sucesso,
  type AcaoDoPlano,
  type AlertaDaFazenda,
  type EntregaDaVisita,
  type FotoDaVisita,
  type PastoDaVisita,
  type PreparoDaVisita,
  type RelatorioDaVisita,
  type RelatorioLido,
  type RelatorioMontado,
  type Resultado,
  type RoteiroPublicado,
  type UltimaVisitaLida,
  type UsuarioParaAutorizar,
  type Visita,
  type VisitaSemRelatorio,
} from '@central/dominio';
import type { FalhaDoPedidoDeGestao, NomeNaFazenda, VisitaIlegivel } from '../gestao/portas.ts';
import type {
  CanalDoRelatorioDaVisita,
  ChaveDoRelatorio,
  LeitorDoRelatorioDaVisita,
  PedidoDoPreparo,
} from '../gestao/portasDoRelatorioDaVisita.ts';

export type RelatoriosEmMemoria = {
  readonly roteiros?: ReadonlyArray<RoteiroPublicado>;
  readonly pastos?: ReadonlyArray<PastoDaVisita>;
  readonly fotos?: ReadonlyArray<FotoDaVisita & { readonly visitaId: string }>;
  readonly guardados?: ReadonlyArray<RelatorioDaVisita>;
  readonly entregas?: ReadonlyArray<EntregaDaVisita>;
  readonly prazoEmDias?: number;
};

type Fazenda = {
  readonly autor: UsuarioParaAutorizar;
  readonly agora: string;
  readonly nomes: ReadonlyArray<NomeNaFazenda>;
  readonly visitas: () => ReadonlyArray<Visita>;
  readonly ilegiveis: ReadonlyArray<VisitaIlegivel>;
  readonly acoes: () => ReadonlyArray<AcaoDoPlano>;
  readonly alertas: () => ReadonlyArray<AlertaDaFazenda>;
};

type Memoria = {
  readonly relatorios: RelatoriosEmMemoria;
  readonly fazenda: Fazenda;
  readonly guardados: Map<string, RelatorioDaVisita>;
  readonly entregas: EntregaDaVisita[];
};

const PRAZO_PADRAO_EM_DIAS = 7;
const TAMANHO_DO_DIA = 10;
const RECUSAS_SEM_PERMISSAO: ReadonlyArray<string> = [
  'sem_vinculo_com_a_fazenda',
  'acao_fora_do_perfil',
  'nao_e_o_responsavel',
];

function recusa(codigo: string): FalhaDoPedidoDeGestao {
  return RECUSAS_SEM_PERMISSAO.includes(codigo) ? { codigo: 'sem_permissao' } : { codigo: 'recusado', motivo: codigo };
}

function pronto<T>(valor: T) {
  return Promise.resolve(sucesso(valor));
}

function doMaisNovo(entregas: ReadonlyArray<EntregaDaVisita>): ReadonlyArray<EntregaDaVisita> {
  return entregas.toSorted((uma, outra) => outra.versao - uma.versao);
}

function entreguesAntesDe({ entregas, fazenda }: Memoria, fazendaId: string, visita: Visita | null) {
  const limite = visita?.checkoutEm ?? visita?.checkinEm ?? fazenda.agora;
  return fazenda
    .visitas()
    .flatMap((outra) => {
      const entrega = doMaisNovo(entregas).find(({ visitaId }) => visitaId === outra.id);
      const encerradaEm = outra.checkoutEm;
      if (entrega === undefined || encerradaEm === null || outra.id === visita?.id) return [];
      if (outra.fazendaId !== fazendaId || Date.parse(encerradaEm) > Date.parse(limite)) return [];
      const { visitaId, versao, entregueEm } = entrega;
      return [{ visita: outra, entrega, entregue: { visitaId, versao, entregueEm, encerradaEm, dia: outra.dia } }];
    })
    .toSorted((uma, outra) => Date.parse(outra.entregue.encerradaEm) - Date.parse(uma.entregue.encerradaEm));
}

function anteriorDe({ fazenda }: Memoria, daFazenda: string, visita: Visita | null) {
  const limite = Date.parse(visita?.checkoutEm ?? visita?.checkinEm ?? fazenda.agora);
  const [ultima] = fazenda
    .visitas()
    .filter(({ id, fazendaId, situacao }) => {
      return id !== visita?.id && fazendaId === daFazenda && situacao === 'concluida';
    })
    .flatMap(({ id, checkoutEm }) => (checkoutEm === null ? [] : [{ visitaId: id, encerradaEm: checkoutEm }]))
    .filter(({ encerradaEm }) => Date.parse(encerradaEm) < limite)
    .toSorted((uma, outra) => Date.parse(outra.encerradaEm) - Date.parse(uma.encerradaEm));
  return ultima ?? null;
}

function lerRelatorio(memoria: Memoria, visitaId: string): RelatorioLido | null {
  const { fazenda, relatorios, guardados, entregas } = memoria;
  const visita = fazenda.visitas().find(({ id }) => id === visitaId);
  if (visita === undefined) return null;
  return {
    fontes: {
      visita,
      guardado: guardados.get(visitaId) ?? null,
      roteiro: roteiroDaVisita(visita, relatorios.roteiros ?? [], Date.parse(fazenda.agora)),
      fotos: (relatorios.fotos ?? []).filter((foto) => foto.visitaId === visitaId),
      acoes: fazenda.acoes().filter(({ fazendaId }) => fazendaId === visita.fazendaId),
      pastos: relatorios.pastos ?? [],
      nomes: fazenda.nomes,
      ultimaEntregue: entreguesAntesDe(memoria, visita.fazendaId, visita)[0]?.entregue ?? null,
      anterior: anteriorDe(memoria, visita.fazendaId, visita),
    },
    entregas: doMaisNovo(entregas.filter((entrega) => entrega.visitaId === visitaId)),
  };
}

function ultimaDoPreparo(memoria: Memoria, fazendaId: string, visita: Visita | null): UltimaVisitaLida | null {
  const ultima = entreguesAntesDe(memoria, fazendaId, visita)[0];
  if (ultima === undefined) return null;
  return {
    ...ultima.entregue,
    resumo: ultima.entrega.relatorio?.resumo ?? '',
    checkinEm: ultima.visita.checkinEm,
    roteiroVersaoId: ultima.visita.roteiroVersaoId ?? null,
    roteiro: ultima.visita.roteiro,
  };
}

function lerPreparo(memoria: Memoria, { fazendaId, visitaId }: PedidoDoPreparo): PreparoDaVisita {
  const { fazenda, relatorios } = memoria;
  const visita = fazenda.visitas().find((outra) => outra.id === visitaId && outra.fazendaId === fazendaId) ?? null;
  const nomeDe = (usuarioId: string) => fazenda.nomes.find((pessoa) => pessoa.usuarioId === usuarioId)?.nome ?? '';
  return montarPreparo({
    fazendaId,
    geradoEm: fazenda.agora,
    ultima: ultimaDoPreparo(memoria, fazendaId, visita),
    anterior: anteriorDe(memoria, fazendaId, visita),
    acoes: fazenda
      .acoes()
      .filter((acao) => acao.fazendaId === fazendaId)
      .map((acao) => ({ ...acao, responsavel: nomeDe(acao.responsavelId) })),
    alertas: fazenda.alertas().filter((alerta) => alerta.fazendaId === fazendaId && alerta.situacao === 'aberto'),
    pastos: relatorios.pastos ?? [],
    roteiros: relatorios.roteiros ?? [],
  });
}

function visitasSemRelatorio({ fazenda, relatorios, entregas }: Memoria): ReadonlyArray<VisitaSemRelatorio> {
  const prazoEmDias = relatorios.prazoEmDias ?? PRAZO_PADRAO_EM_DIAS;
  return fazenda
    .visitas()
    .filter(({ id, situacao }) => situacao === 'concluida' && !entregas.some(({ visitaId }) => visitaId === id))
    .map(({ id, fazendaId, consultorId, dia }) => ({ visitaId: id, fazendaId, consultorId, dia, prazoEmDias }));
}

function criarLeitor(memoria: Memoria): LeitorDoRelatorioDaVisita {
  const { fazenda, relatorios, entregas } = memoria;
  const fazendaDa = (visitaId: string) => fazenda.visitas().find(({ id }) => id === visitaId)?.fazendaId;
  return {
    lerRelatorioDaVisita: (visitaId) =>
      fazenda.ilegiveis.some(({ id }) => id === visitaId)
        ? Promise.resolve(falha({ codigo: 'visita_ilegivel' }))
        : pronto(lerRelatorio(memoria, visitaId)),
    lerPreparoDaVisita: (pedido) => pronto(lerPreparo(memoria, pedido)),
    lerRoteirosPublicados: () => pronto(relatorios.roteiros ?? []),
    lerEntregasDasVisitas: (fazendaId) =>
      pronto(doMaisNovo(entregas).filter(({ visitaId }) => fazendaDa(visitaId) === fazendaId)),
    lerVisitasSemRelatorio: () => pronto(visitasSemRelatorio(memoria)),
    abrirFotosDaVisita: (caminhos) =>
      pronto(caminhos.map((caminho) => ({ caminho, endereco: `blob:memoria/${caminho}` }))),
  };
}

function montado(memoria: Memoria, { visitaId, fazendaId }: ChaveDoRelatorio) {
  const lido = lerRelatorio(memoria, visitaId);
  if (lido === null || lido.fontes.visita.fazendaId !== fazendaId) return null;
  const hoje = memoria.fazenda.agora.slice(0, TAMANHO_DO_DIA);
  return { lido, relatorio: montarRelatorio({ ...lido.fontes, hoje }) };
}

function registrarEntrega(
  { entregas, fazenda }: Memoria,
  { entregaId, conferido }: { readonly entregaId: string; readonly conferido?: string | undefined },
  { lido, relatorio }: { readonly lido: RelatorioLido; readonly relatorio: RelatorioMontado },
): Resultado<EntregaDaVisita, FalhaDoPedidoDeGestao> {
  const conferida = conferirEntregaDoRelatorio(fazenda.autor, lido.fontes.visita, relatorio);
  if (!conferida.ok) return falha(recusa(conferida.erro.codigo));
  const [ultima] = lido.entregas;
  if (ultima !== undefined && novidadeDepoisDaEntrega(ultima, relatorio) === null) return sucesso(ultima);
  if (conferido !== undefined && conferido !== marcaDaConferencia(relatorio)) return falha(recusa('relatorio_mudou'));
  const entrega = {
    entregaId,
    visitaId: relatorio.visitaId,
    versao: (ultima?.versao ?? 0) + 1,
    entregueEm: fazenda.agora,
    caminho: `${relatorio.fazendaId}/${entregaId}.pdf`,
    relatorio: congelarRelatorio(relatorio),
  };
  entregas.push(entrega);
  return sucesso(entrega);
}

function criarCanal(memoria: Memoria): CanalDoRelatorioDaVisita {
  const { fazenda, relatorios, guardados } = memoria;
  const inexistente = () => Promise.resolve(falha(recusa('registro_nao_encontrado')));
  const fotosDa = (visitaId: string) => (relatorios.fotos ?? []).filter((foto) => foto.visitaId === visitaId);
  return {
    enviarRelatorioDaVisita: ({ id, comando }) => {
      const visita = fazenda.visitas().find((outra) => outra.id === id) ?? null;
      const base = { atual: guardados.get(id) ?? null, visita, fotos: fotosDa(id) };
      const decidido = decidirRelatorio(base, comando, fazenda);
      if (!decidido.ok) return Promise.resolve(falha(recusa(decidido.erro.codigo)));
      guardados.set(id, decidido.valor);
      return pronto(null);
    },
    verPreviaDoRelatorio: (chave) => {
      const pedido = montado(memoria, chave);
      if (pedido === null) return inexistente();
      return pronto(new TextEncoder().encode(`%PDF ${JSON.stringify(congelarRelatorio(pedido.relatorio))}`));
    },
    entregarRelatorioDaVisita: ({ entregaId, conferido, ...chave }) => {
      const pedido = montado(memoria, chave);
      return pedido === null
        ? inexistente()
        : Promise.resolve(registrarEntrega(memoria, { entregaId, conferido }, pedido));
    },
    guardarFotoDoRelatorio: ({ visitaId, fotoId }) => {
      const permitida = fotosDa(visitaId).some((foto) => foto.id === fotoId && podeIrNoRelatorio(foto));
      return permitida ? pronto(null) : Promise.resolve(falha(recusa('foto_fora_do_relatorio')));
    },
  };
}

export function criarRelatoriosDaGestaoEmMemoria(relatorios: RelatoriosEmMemoria, fazenda: Fazenda) {
  const memoria: Memoria = {
    relatorios,
    fazenda,
    guardados: new Map((relatorios.guardados ?? []).map((guardado) => [guardado.id, guardado])),
    entregas: [...(relatorios.entregas ?? [])],
  };
  return { leitor: criarLeitor(memoria), canal: criarCanal(memoria) };
}
