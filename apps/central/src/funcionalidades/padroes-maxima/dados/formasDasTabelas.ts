import {
  GRAVIDADES_DO_ALERTA_PADRAO,
  type AlertaDoPadrao,
  type ConteudoDasRecomendacoes,
  type ConteudoDosAlertas,
  type ConteudoDosModelosSanitarios,
  type ItemDoModeloSanitario,
  type RecomendacaoDoPadrao,
} from '@central/dominio';
import type { FormaDaTabela } from '../componentes/TelaDeTabelaDocumental.tsx';
import type { ColunaEditavel } from '../componentes/TabelaEditavelDoPadrao.tsx';

type CampoDeTexto<I> = { readonly [K in keyof I]: I[K] extends string ? K : never }[keyof I];

function texto<I>(rotulo: string, campo: CampoDeTexto<I>, alinhamento: 'esquerda' | 'direita'): ColunaEditavel<I> {
  return {
    rotulo,
    alinhamento,
    ler: (item) => String(item[campo]),
    escrever: (item, valor) => ({ ...item, [campo]: valor }),
    opcoes: [],
    selo: () => 'nenhum',
  };
}

const PALAVRA_DA_GRAVIDADE = { warning: 'Atenção', danger: 'Crítico' } as const;

function gravidadeDo(valor: string): AlertaDoPadrao['gravidade'] {
  return GRAVIDADES_DO_ALERTA_PADRAO.find((gravidade) => gravidade === valor) ?? 'warning';
}

const COLUNA_DA_GRAVIDADE: ColunaEditavel<AlertaDoPadrao> = {
  rotulo: 'Gravidade',
  alinhamento: 'esquerda',
  ler: (item) => item.gravidade,
  escrever: (item, valor) => ({ ...item, gravidade: gravidadeDo(valor) }),
  opcoes: GRAVIDADES_DO_ALERTA_PADRAO.map((valor) => ({ valor, rotulo: PALAVRA_DA_GRAVIDADE[valor] })),
  selo: (item) => item.gravidade,
};

export const FORMA_DOS_MODELOS: FormaDaTabela<ConteudoDosModelosSanitarios, ItemDoModeloSanitario> = {
  codigo: 'T-605',
  titulo: 'Modelos sanitários',
  nota: 'Modelo: Cria GO/MT. O modelo vale para as fazendas da UF; a obrigatoriedade por lei vem da UF.',
  larguras: ['w-[20%]', 'w-[28%]', 'w-[20%]', 'w-[32%]'],
  colunasDiscretas: [],
  estiloDoSelo: 'selo',
  colunas: [
    texto('Vacina / procedimento', 'procedimento', 'esquerda'),
    texto('Categoria · idade', 'publico', 'esquerda'),
    texto('Mês', 'meses', 'esquerda'),
    texto('Obrigatória por lei (UF)', 'obrigatoriedade', 'esquerda'),
  ],
  itensDe: (conteudo) => conteudo.itens,
  comItens: (conteudo, itens) => ({ ...conteudo, itens }),
};

export const FORMA_DOS_ALERTAS: FormaDaTabela<ConteudoDosAlertas, AlertaDoPadrao> = {
  codigo: 'T-607',
  titulo: 'Alertas e prazos',
  nota: 'Gravidade sempre com cor, ícone e palavra.',
  larguras: ['w-[26%]', 'w-[20%]', 'w-[24%]', 'w-[30%]'],
  colunasDiscretas: [],
  estiloDoSelo: 'texto',
  colunas: [
    texto('Alerta', 'alerta', 'esquerda'),
    texto('Limite', 'limite', 'esquerda'),
    COLUNA_DA_GRAVIDADE,
    texto('Prazo para agir (dias)', 'prazo', 'direita'),
  ],
  itensDe: (conteudo) => conteudo.itens,
  comItens: (conteudo, itens) => ({ ...conteudo, itens }),
};

export const FORMA_DAS_RECOMENDACOES: FormaDaTabela<ConteudoDasRecomendacoes, RecomendacaoDoPadrao> = {
  codigo: 'T-610',
  titulo: 'Recomendações padrão',
  nota: 'As recomendações ligadas a um item do roteiro aparecem como ação sugerida na visita.',
  larguras: ['w-[23%]', 'w-[9%]', 'w-[24%]', 'w-[44%]'],
  colunasDiscretas: [3],
  estiloDoSelo: 'selo',
  colunas: [
    texto('Recomendação', 'titulo', 'esquerda'),
    texto('Área', 'area', 'esquerda'),
    texto('Gatilho (item do roteiro)', 'gatilho', 'esquerda'),
    texto('Texto padrão (o consultor pode ajustar)', 'texto', 'esquerda'),
  ],
  itensDe: (conteudo) => conteudo.itens,
  comItens: (conteudo, itens) => ({ ...conteudo, itens }),
};
