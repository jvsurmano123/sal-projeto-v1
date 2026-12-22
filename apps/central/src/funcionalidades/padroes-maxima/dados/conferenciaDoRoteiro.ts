import { LIMITES_DA_ESCALA, lerNumeroDaMedida, type ConteudoDoRoteiroDeVisita } from '@central/dominio';
import { nomeDaPergunta, nomeDaSecao } from './ordemDoRoteiro.ts';
import { motivoParaNaoPublicar } from './padraoNaTela.ts';
import {
  perguntasDoRoteiro,
  roteiroParaGravar,
  type PerguntaEmEdicao,
  type RoteiroEmEdicao,
  type SecaoEmEdicao,
} from './roteiroEmEdicao.ts';

export type ErrosDaPergunta = {
  readonly pergunta: string | undefined;
  readonly unidade: string | undefined;
  readonly alvo: string | undefined;
};

export type ErrosDaSecao = { readonly titulo: string | undefined; readonly perguntas: string | undefined };

function pedeUnidade({ forma }: PerguntaEmEdicao): boolean {
  return forma === 'numero' || forma === 'por_pasto';
}

function alvoSemNumero({ forma, sentido, alvo }: PerguntaEmEdicao): boolean {
  return forma !== 'sem_medida' && sentido !== 'sem_alvo' && lerNumeroDaMedida(alvo) === null;
}

function erroDoAlvo(pergunta: PerguntaEmEdicao): string | undefined {
  if (pergunta.sentido === 'sem_alvo' || pergunta.forma === 'sem_medida') return undefined;
  if (pergunta.alvo.trim() === '') return 'Escreva o número do alvo ou escolha "Sem alvo".';
  const valor = lerNumeroDaMedida(pergunta.alvo);
  if (valor === null) return 'Escreva só o número, com até 2 casas. Exemplo: 22,5.';
  if (pergunta.forma === 'escala' && valor > LIMITES_DA_ESCALA.maximo) return 'O alvo da escala vai de 0 a 5.';
  return undefined;
}

export function errosDaPergunta(pergunta: PerguntaEmEdicao): ErrosDaPergunta {
  const semUnidade = pedeUnidade(pergunta) && pergunta.unidade.trim() === '';
  return {
    pergunta: pergunta.pergunta.trim() === '' ? 'Escreva a pergunta.' : undefined,
    unidade: semUnidade ? 'Escreva a unidade. Exemplo: cm.' : undefined,
    alvo: erroDoAlvo(pergunta),
  };
}

export function perguntaComErro(pergunta: PerguntaEmEdicao): boolean {
  return Object.values(errosDaPergunta(pergunta)).some((erro) => erro !== undefined);
}

export function errosDaSecao({ titulo, perguntas }: SecaoEmEdicao): ErrosDaSecao {
  return {
    titulo: titulo.trim() === '' ? 'Escreva o nome da seção.' : undefined,
    perguntas: perguntas.length === 0 ? 'Seção sem pergunta. Crie uma pergunta ou tire a seção.' : undefined,
  };
}

function motivoDaPergunta(pergunta: PerguntaEmEdicao): string | undefined {
  const erros = errosDaPergunta(pergunta);
  if (erros.pergunta !== undefined) return 'uma pergunta sem texto';
  if (erros.unidade !== undefined) return `a unidade de "${nomeDaPergunta(pergunta)}"`;
  return erros.alvo === undefined ? undefined : `o alvo de "${nomeDaPergunta(pergunta)}"`;
}

function motivoDaSecao(secao: SecaoEmEdicao): string | undefined {
  const erros = errosDaSecao(secao);
  if (erros.titulo !== undefined) return 'uma seção sem nome';
  if (erros.perguntas !== undefined) return `a seção "${nomeDaSecao(secao)}" sem nenhuma pergunta`;
  return secao.perguntas.map(motivoDaPergunta).find((motivo) => motivo !== undefined);
}

export function motivoParaNaoPublicarORoteiro(roteiro: RoteiroEmEdicao): string | undefined {
  if (roteiro.secoes.length === 0) return 'o roteiro sem nenhuma seção';
  const motivo = roteiro.secoes.map(motivoDaSecao).find((encontrado) => encontrado !== undefined);
  return motivo ?? motivoParaNaoPublicar(roteiroParaGravar(roteiro));
}

export function motivoParaNaoSalvarORoteiro(roteiro: RoteiroEmEdicao): string | undefined {
  const ilegivel = perguntasDoRoteiro(roteiro).find(alvoSemNumero);
  return ilegivel === undefined ? undefined : `o alvo de "${nomeDaPergunta(ilegivel)}"`;
}

export type MudancasDoRoteiro = { readonly perguntas: ReadonlySet<string>; readonly total: number };

function lugares({ secoes }: ConteudoDoRoteiroDeVisita, conhecidos: ReadonlySet<string>): string {
  const nomes = secoes.flatMap(({ id, itens }) => [`# ${id}`, ...itens.map((item) => item.id)]);
  return nomes.filter((nome) => conhecidos.has(nome)).join('\n');
}

function partes({ secoes }: ConteudoDoRoteiroDeVisita): ReadonlyMap<string, string> {
  const titulos = secoes.map(({ id, titulo }): [string, string] => [`# ${id}`, titulo]);
  const itens = secoes.flatMap((secao) => secao.itens.map((item): [string, string] => [item.id, JSON.stringify(item)]));
  return new Map([...titulos, ...itens]);
}

export function mudancasDoRoteiro(
  atual: ConteudoDoRoteiroDeVisita,
  publicado: ConteudoDoRoteiroDeVisita | null,
): MudancasDoRoteiro {
  const partesAtuais = partes(atual);
  if (publicado === null) return { perguntas: new Set(), total: partesAtuais.size };
  const publicadas = partes(publicado);
  const mudadas = [...partesAtuais].filter(([id, texto]) => publicadas.get(id) !== texto).map(([id]) => id);
  const tiradas = [...publicadas.keys()].filter((id) => !partesAtuais.has(id)).length;
  const comuns = new Set([...partesAtuais.keys()].filter((id) => publicadas.has(id)));
  const reordenado = lugares(atual, comuns) === lugares(publicado, comuns) ? 0 : 1;
  return { perguntas: new Set(mudadas), total: mudadas.length + tiradas + reordenado };
}
