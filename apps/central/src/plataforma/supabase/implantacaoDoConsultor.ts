import {
  areaVigenteEmHa,
  faltasParaAbrirFazenda,
  FREQUENCIAS_DE_VISITA,
  type ItemDoMinimoParaAbrirFazenda,
} from '@central/dominio';
import type {
  CadastroDeClientes,
  DonoDaImplantacao,
  ImplantacaoDaFazenda,
  ItemDoMinimo,
  LoteDaImplantacao,
} from '../../funcionalidades/consultor/tipos.ts';

type Nomeado = { readonly id: string; readonly nome: string };

export type LinhasDaImplantacao = {
  readonly fazenda: Nomeado & { readonly fuso: string };
  readonly retiros: ReadonlyArray<Nomeado>;
  readonly pastos: ReadonlyArray<
    Nomeado & {
      readonly retiro_id: string;
      readonly area_oficial_ha: number | null;
      readonly area_calculada_ha: number | null;
      readonly vale_a_calculada: boolean;
    }
  >;
  readonly lotes: ReadonlyArray<Nomeado & { readonly local_id: string }>;
  readonly composicoes: ReadonlyArray<{
    readonly id: string;
    readonly lote_id: string;
    readonly categoria_id: string;
    readonly cabecas: number;
    readonly era: string;
    readonly era_estimada: boolean;
    readonly raca_id: string | null;
  }>;
  readonly categorias: ReadonlyArray<Nomeado>;
  readonly racas: ReadonlyArray<Nomeado>;
  readonly cochos: ReadonlyArray<Nomeado & { readonly pasto_id: string; readonly principal: boolean }>;
  readonly pessoas: ReadonlyArray<{ readonly nome: string; readonly papel: string }>;
  readonly convitesDeAdmin: ReadonlyArray<{ readonly nome: string; readonly situacao: string; readonly expira_em: string }>;
  readonly abertura: { readonly aberta_em: string; readonly aberta_por: string } | null;
  readonly agora: string;
};

const ROTULO_DA_FREQUENCIA: Readonly<Record<(typeof FREQUENCIAS_DE_VISITA)[number], string>> = {
  semanal: 'Semanal',
  quinzenal: 'Quinzenal',
  mensal: 'Mensal',
  bimestral: 'Bimestral',
};

const ROTULO_DO_MINIMO: Readonly<Record<ItemDoMinimoParaAbrirFazenda, string>> = {
  retiro: 'Fazenda e pelo menos 1 retiro',
  pasto: 'Pastos',
  lote: 'Lotes com cabeças e categoria',
  lote_sem_cabecas: 'Todo lote com cabeças',
  dono: 'Dono convidado',
};

function lotesLidos(linhas: LinhasDaImplantacao): ReadonlyArray<LoteDaImplantacao> {
  return linhas.lotes.map((lote) => ({
    id: lote.id,
    nome: lote.nome,
    pasto: lote.local_id,
    composicao: linhas.composicoes
      .filter((linha) => linha.lote_id === lote.id)
      .map((linha) => ({
        id: linha.id,
        categoria: linha.categoria_id,
        cabecas: linha.cabecas,
        era: linha.era.slice(0, 7),
        eraEstimada: linha.era_estimada,
        raca: linha.raca_id ?? '',
      })),
  }));
}

function donosLidos(linhas: LinhasDaImplantacao): ReadonlyArray<DonoDaImplantacao> {
  const ativos = linhas.pessoas
    .filter(({ papel }) => papel === 'admin' || papel === 'dono_cliente')
    .map(({ nome }) => nome)
    .filter((nome, indice, nomes) => nomes.indexOf(nome) === indice)
    .map((nome): DonoDaImplantacao => ({ nome, situacao: 'ativo' }));
  const convidados = linhas.convitesDeAdmin
    .filter((convite) => convite.situacao === 'pendente' && convite.expira_em > linhas.agora)
    .map(({ nome }): DonoDaImplantacao => ({ nome, situacao: 'convidado' }));
  return [...ativos, ...convidados];
}

function faltasDaImplantacao(linhas: LinhasDaImplantacao, lotes: ReadonlyArray<LoteDaImplantacao>, donos: number) {
  const comCabecas = lotes.filter((lote) => lote.composicao.some((linha) => linha.cabecas > 0)).length;
  return faltasParaAbrirFazenda({
    retiros: linhas.retiros.length,
    pastos: linhas.pastos.length,
    lotes: comCabecas,
    lotesIncompletos: lotes.length - comCabecas,
    donoConvidado: donos > 0,
  });
}

function minimoDaFazenda(
  faltas: ReadonlyArray<ItemDoMinimoParaAbrirFazenda>,
  cochos: number,
): ReadonlyArray<ItemDoMinimo> {
  const obrigatorios = (['retiro', 'pasto', 'lote', 'dono'] as const).map(
    (item): ItemDoMinimo => ({
      id: item,
      rotulo: ROTULO_DO_MINIMO[item],
      feito: faltas.includes(item) || (item === 'lote' && faltas.includes('lote_sem_cabecas')) ? 'nao' : 'sim',
    }),
  );
  return [
    ...obrigatorios,
    { id: 'cochos', rotulo: cochos > 0 ? 'Cochos' : 'Cochos · podem vir depois', feito: cochos > 0 ? 'sim' : 'pulado' },
    { id: 'estoque', rotulo: 'Estoque inicial · saldo inicial desconhecido', feito: 'pulado' },
  ];
}

export function implantacaoDaFazenda(linhas: LinhasDaImplantacao): ImplantacaoDaFazenda {
  const lotes = lotesLidos(linhas);
  const donos = donosLidos(linhas);
  const faltas = faltasDaImplantacao(linhas, lotes, donos.length);
  return {
    origem: 'banco',
    fazendaId: linhas.fazenda.id,
    fazenda: linhas.fazenda.nome,
    fuso: linhas.fazenda.fuso,
    retiros: linhas.retiros,
    pastos: linhas.pastos.map((pasto) => ({
      id: pasto.id,
      nome: pasto.nome,
      retiro: pasto.retiro_id,
      areaHa: areaVigenteEmHa({
        areaOficialHa: pasto.area_oficial_ha,
        areaCalculadaHa: pasto.area_calculada_ha,
        valeACalculada: pasto.vale_a_calculada,
      }),
      capacidadeUa: null,
    })),
    lotes,
    categorias: linhas.categorias,
    racas: linhas.racas,
    cochos: linhas.cochos.map(({ id, nome, pasto_id, principal }) => ({ id, nome, pasto: pasto_id, principal })),
    convidados: linhas.pessoas.map((pessoa) => `${pessoa.nome} (${pessoa.papel})`),
    donos,
    abertura:
      linhas.abertura === null
        ? null
        : { abertaEm: linhas.abertura.aberta_em, abertaPor: linhas.abertura.aberta_por },
    faltas,
    minimo: minimoDaFazenda(faltas, linhas.cochos.length),
  };
}

export function cadastroDaCarteira(
  clientes: ReadonlyArray<{ readonly cpf_cnpj: string | null; readonly nome: string }>,
): CadastroDeClientes {
  return {
    origem: 'banco',
    jaCadastrados: clientes.flatMap((cliente) =>
      cliente.cpf_cnpj === null
        ? []
        : [{ documento: cliente.cpf_cnpj, cliente: cliente.nome, consultor: 'da sua carteira' }],
    ),
    frequencias: FREQUENCIAS_DE_VISITA.map((valor) => ({ valor, rotulo: ROTULO_DA_FREQUENCIA[valor] })),
  };
}
