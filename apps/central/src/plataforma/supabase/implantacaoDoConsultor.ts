import { areaVigenteEmHa, FREQUENCIAS_DE_VISITA } from '@central/dominio';
import type { CadastroDeClientes, ImplantacaoDaFazenda, ItemDoMinimo } from '../../funcionalidades/consultor/tipos.ts';

type Nomeado = { readonly id: string; readonly nome: string };

export type LinhasDaImplantacao = {
  readonly fazenda: Nomeado;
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
    readonly lote_id: string;
    readonly categoria_id: string;
    readonly cabecas: number;
  }>;
  readonly categorias: ReadonlyArray<Nomeado>;
  readonly pessoas: ReadonlyArray<{ readonly nome: string; readonly papel: string }>;
};

const ROTULO_DA_FREQUENCIA: Readonly<Record<(typeof FREQUENCIAS_DE_VISITA)[number], string>> = {
  semanal: 'Semanal',
  quinzenal: 'Quinzenal',
  mensal: 'Mensal',
  bimestral: 'Bimestral',
};

function feito(quantos: number): ItemDoMinimo['feito'] {
  return quantos > 0 ? 'sim' : 'nao';
}

function minimoDaFazenda(linhas: LinhasDaImplantacao): ReadonlyArray<ItemDoMinimo> {
  return [
    { id: 'retiros', rotulo: 'Fazenda e retiros', feito: feito(linhas.retiros.length) },
    { id: 'pastos', rotulo: 'Pelo menos 1 pasto', feito: feito(linhas.pastos.length) },
    { id: 'lotes', rotulo: 'Pelo menos 1 lote', feito: feito(linhas.lotes.length) },
    { id: 'estoque', rotulo: 'Estoque inicial · saldo inicial desconhecido', feito: 'pulado' },
    { id: 'usuarios', rotulo: 'Usuários da fazenda', feito: feito(linhas.pessoas.length) },
  ];
}

function loteLido(linhas: LinhasDaImplantacao, lote: LinhasDaImplantacao['lotes'][number]) {
  const composicoes = linhas.composicoes.filter((composicao) => composicao.lote_id === lote.id);
  return {
    id: lote.id,
    nome: lote.nome,
    cabecas: composicoes.reduce((soma, composicao) => soma + composicao.cabecas, 0),
    pasto: lote.local_id,
    categoria: composicoes[0]?.categoria_id ?? '',
  };
}

export function implantacaoDaFazenda(linhas: LinhasDaImplantacao): ImplantacaoDaFazenda {
  return {
    origem: 'banco',
    fazendaId: linhas.fazenda.id,
    fazenda: linhas.fazenda.nome,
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
    lotes: linhas.lotes.map((lote) => loteLido(linhas, lote)),
    categorias: linhas.categorias,
    convidados: linhas.pessoas.map((pessoa) => `${pessoa.nome} (${pessoa.papel})`),
    minimo: minimoDaFazenda(linhas),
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
