import {
  decidirAcao,
  decidirAlerta,
  decidirCarteira,
  decidirComentario,
  decidirContrato,
  decidirEquipe,
  decidirPedido,
  decidirSatisfacao,
  decidirVisita,
  falha,
  sucesso,
  type AcaoDoPlano,
  type AlertaDaFazenda,
  type CarteiraDoCliente,
  type ComentarioDaAcao,
  type Contrato,
  type ContextoDoComando,
  type PedidoDeAprovacao,
  type PessoaDaFazenda,
  type Resultado,
  type RespostaDeSatisfacao,
  type UsuarioParaAutorizar,
  type Visita,
} from '@central/dominio';
import type {
  CanalDaGestao,
  EnvioDaGestao,
  LeitorDaGestao,
  NomeNaFazenda,
  SugestaoParaAFazenda,
  VisitaIlegivel,
} from '../gestao/portas.ts';
import { criarContratosEmMemoria } from './contratosEmMemoria.ts';
import { criarRelatoriosDaGestaoEmMemoria, type RelatoriosEmMemoria } from './relatoriosDaGestaoEmMemoria.ts';

export type GestaoEmMemoria = {
  readonly autor: UsuarioParaAutorizar;
  readonly agora: string;
  readonly acoes?: ReadonlyArray<AcaoDoPlano>;
  readonly alertas?: ReadonlyArray<AlertaDaFazenda>;
  readonly visitas?: ReadonlyArray<Visita>;
  readonly visitasIlegiveis?: ReadonlyArray<VisitaIlegivel>;
  readonly pedidos?: ReadonlyArray<PedidoDeAprovacao>;
  readonly equipe?: ReadonlyArray<PessoaDaFazenda>;
  readonly socios?: ReadonlyArray<string>;
  readonly contratos?: ReadonlyArray<Contrato>;
  readonly comentarios?: ReadonlyArray<ComentarioDaAcao>;
  readonly satisfacao?: ReadonlyArray<RespostaDeSatisfacao>;
  readonly carteiras?: ReadonlyArray<CarteiraDoCliente>;
  readonly nomes?: ReadonlyArray<NomeNaFazenda>;
  readonly retiros?: ReadonlyArray<{ readonly id: string; readonly nome: string }>;
  readonly sugestoes?: ReadonlyArray<SugestaoParaAFazenda>;
  readonly diasDoAvisoDeRenovacao?: number | null;
  readonly relatorios?: RelatoriosEmMemoria;
};

type Decidir<T, C> = (
  atual: T | null,
  comando: C,
  contexto: ContextoDoComando,
) => Resultado<T, { readonly codigo: string }>;

const SEM_PERMISSAO = ['sem_vinculo_com_a_fazenda', 'acao_fora_do_perfil'];

function criarColecao<T extends { readonly id: string }, C>(
  iniciais: ReadonlyArray<T> | undefined,
  decidir: Decidir<T, C>,
  contexto: ContextoDoComando,
) {
  const guardados = new Map((iniciais ?? []).map((registro) => [registro.id, registro]));
  return {
    todos: () => [...guardados.values()],
    enviar: (pedido: { readonly id: string; readonly comando: C }): EnvioDaGestao => {
      const decidido = decidir(guardados.get(pedido.id) ?? null, pedido.comando, contexto);
      if (!decidido.ok) {
        const { codigo } = decidido.erro;
        return Promise.resolve(
          falha(SEM_PERMISSAO.includes(codigo) ? { codigo: 'sem_permissao' } : { codigo: 'recusado', motivo: codigo }),
        );
      }
      guardados.set(pedido.id, decidido.valor);
      return Promise.resolve(sucesso(null));
    },
  };
}

function pronto<T>(valor: T) {
  return Promise.resolve(sucesso(valor));
}

function criarColecoes(gestao: GestaoEmMemoria) {
  const contexto = { autor: gestao.autor, agora: gestao.agora };
  return {
    acoes: criarColecao(gestao.acoes, decidirAcao, contexto),
    alertas: criarColecao(gestao.alertas, decidirAlerta, contexto),
    visitas: criarColecao(gestao.visitas, decidirVisita, contexto),
    pedidos: criarColecao(gestao.pedidos, decidirPedido, contexto),
    equipe: criarColecao(gestao.equipe, decidirEquipe, contexto),
    contratos: criarColecao(gestao.contratos, decidirContrato, contexto),
    comentarios: criarColecao(gestao.comentarios, decidirComentario, contexto),
    satisfacao: criarColecao(gestao.satisfacao, decidirSatisfacao, contexto),
    carteiras: criarColecao(gestao.carteiras, decidirCarteira, contexto),
  };
}

type Colecoes = ReturnType<typeof criarColecoes>;

function criarLeitor(colecoes: Colecoes, gestao: GestaoEmMemoria): LeitorDaGestao {
  return {
    lerAcoes: ({ fazendaId }) =>
      pronto(colecoes.acoes.todos().filter((acao) => fazendaId === null || acao.fazendaId === fazendaId)),
    lerAlertas: () => pronto(colecoes.alertas.todos()),
    lerVisitas: ({ inicio, fim }) => {
      const noPeriodo = ({ dia }: { readonly dia: string }) => dia >= inicio && dia <= fim;
      return pronto({
        visitas: colecoes.visitas.todos().filter(noPeriodo),
        ilegiveis: (gestao.visitasIlegiveis ?? []).filter(noPeriodo),
      });
    },
    lerVisita: (id) =>
      (gestao.visitasIlegiveis ?? []).some((visita) => visita.id === id)
        ? Promise.resolve(falha({ codigo: 'visita_ilegivel' }))
        : pronto(colecoes.visitas.todos().find((visita) => visita.id === id) ?? null),
    lerPedidos: (fazendaId) => pronto(colecoes.pedidos.todos().filter((pedido) => pedido.fazendaId === fazendaId)),
    lerEquipe: (fazendaId) => pronto(colecoes.equipe.todos().filter((pessoa) => pessoa.fazendaId === fazendaId)),
    ...(gestao.socios === undefined ? {} : { lerSociosDaFazenda: () => pronto(gestao.socios ?? []) }),
    lerNomes: () => pronto(gestao.nomes ?? []),
    lerRetiros: () => pronto(gestao.retiros ?? []),
    lerContratos: () => pronto(colecoes.contratos.todos()),
    ...(gestao.sugestoes === undefined ? {} : { lerSugestoesDaFazenda: () => pronto(gestao.sugestoes ?? []) }),
    lerDiasDoAvisoDeRenovacao: () => pronto(gestao.diasDoAvisoDeRenovacao ?? null),
    lerComentarios: (acaoId) =>
      pronto(colecoes.comentarios.todos().filter((comentario) => comentario.acaoId === acaoId)),
  };
}

function canalEmMemoria(
  colecoes: ReturnType<typeof criarColecoes>,
  contratos: ReturnType<typeof criarContratosEmMemoria>,
): CanalDaGestao {
  return {
    enviarAcao: colecoes.acoes.enviar,
    enviarAlerta: colecoes.alertas.enviar,
    enviarVisita: colecoes.visitas.enviar,
    enviarAprovacao: colecoes.pedidos.enviar,
    enviarEquipe: colecoes.equipe.enviar,
    enviarContrato: contratos.enviarContrato,
    enviarPdfDoContrato: contratos.enviarPdfDoContrato,
    baixarPdfDoContrato: contratos.baixarPdfDoContrato,
    enviarComentario: colecoes.comentarios.enviar,
    enviarSatisfacao: colecoes.satisfacao.enviar,
    enviarCarteira: colecoes.carteiras.enviar,
    decidirDespesa: ({ tipo, motivo }) =>
      tipo === 'recusar' && (motivo ?? '').trim() === ''
        ? Promise.resolve(falha({ codigo: 'recusado', motivo: 'motivo_obrigatorio' }))
        : Promise.resolve(sucesso(null)),
  };
}

function criarRelatorios(colecoes: Colecoes, gestao: GestaoEmMemoria) {
  if (gestao.relatorios === undefined) return { leitor: {}, canal: {} };
  return criarRelatoriosDaGestaoEmMemoria(gestao.relatorios, {
    autor: gestao.autor,
    agora: gestao.agora,
    nomes: gestao.nomes ?? [],
    visitas: colecoes.visitas.todos,
    ilegiveis: gestao.visitasIlegiveis ?? [],
    acoes: colecoes.acoes.todos,
    alertas: colecoes.alertas.todos,
  });
}

export function criarGestaoEmMemoria(gestao: GestaoEmMemoria): {
  readonly leitor: LeitorDaGestao;
  readonly canal: CanalDaGestao;
} {
  const colecoes = criarColecoes(gestao);
  const contratos = criarContratosEmMemoria({
    autor: gestao.autor,
    agora: gestao.agora,
    contratos: colecoes.contratos,
  });
  const relatorios = criarRelatorios(colecoes, gestao);
  return {
    leitor: {
      ...criarLeitor(colecoes, gestao),
      lerContratos: contratos.lerContratos,
      lerHistoricoDoContrato: contratos.lerHistoricoDoContrato,
      ...relatorios.leitor,
    },
    canal: { ...canalEmMemoria(colecoes, contratos), ...relatorios.canal },
  };
}
