import {
  FORMAS_DA_MEDIDA,
  itemComMedida,
  lerNumeroDaMedida,
  medidaDoItem,
  SENTIDOS_DO_ALVO,
  textosDoTipo,
  type ConteudoDoRoteiroDeVisita,
  type ItemDoRoteiroDeVisita,
  type MedidaDoItem,
  type SimOuNao,
} from '@central/dominio';

export const FORMAS_DA_RESPOSTA = ['sem_medida', ...FORMAS_DA_MEDIDA] as const;
export const ESCOLHAS_DO_ALVO = ['sem_alvo', ...SENTIDOS_DO_ALVO] as const;

export type PerguntaEmEdicao = {
  readonly id: string;
  readonly pergunta: string;
  readonly forma: (typeof FORMAS_DA_RESPOSTA)[number];
  readonly unidade: string;
  readonly sentido: (typeof ESCOLHAS_DO_ALVO)[number];
  readonly alvo: string;
  readonly marca: string;
  readonly sugereAcao: SimOuNao;
  readonly fotoObrigatoria: SimOuNao;
  readonly recomendacaoLigada: string;
};

export type SecaoEmEdicao = {
  readonly id: string;
  readonly titulo: string;
  readonly perguntas: ReadonlyArray<PerguntaEmEdicao>;
};

export type RoteiroEmEdicao = {
  readonly tiposDeResposta: ReadonlyArray<string>;
  readonly secoes: ReadonlyArray<SecaoEmEdicao>;
};

export type TrocaNaPergunta = Partial<Omit<PerguntaEmEdicao, 'id' | 'marca' | 'recomendacaoLigada'>>;

function perguntaParaEditar(item: ItemDoRoteiroDeVisita): PerguntaEmEdicao {
  const { id, pergunta, marca, sugereAcao, fotoObrigatoria, recomendacaoLigada } = item;
  const medida = medidaDoItem(item);
  const alvo = medida?.alvo ?? null;
  return {
    id,
    pergunta,
    forma: medida?.forma ?? 'sem_medida',
    unidade: medida?.unidade ?? '',
    sentido: alvo?.sentido ?? 'sem_alvo',
    alvo: alvo === null ? '' : String(alvo.valor).replace('.', ','),
    marca,
    sugereAcao,
    fotoObrigatoria,
    recomendacaoLigada,
  };
}

export function roteiroParaEditar({ tiposDeResposta, secoes }: ConteudoDoRoteiroDeVisita): RoteiroEmEdicao {
  return {
    tiposDeResposta,
    secoes: secoes.map(({ id, titulo, itens }) => ({ id, titulo, perguntas: itens.map(perguntaParaEditar) })),
  };
}

export function alvoDaPergunta({ forma, sentido, alvo }: PerguntaEmEdicao): MedidaDoItem['alvo'] {
  if (forma === 'sem_medida' || sentido === 'sem_alvo') return null;
  return { sentido, valor: lerNumeroDaMedida(alvo) ?? Number.NaN };
}

export function medidaDaPergunta(pergunta: PerguntaEmEdicao): MedidaDoItem | null {
  const { forma } = pergunta;
  if (forma === 'sem_medida') return null;
  const unidade = forma === 'escala' ? '' : pergunta.unidade.trim();
  return { forma, unidade, alvo: alvoDaPergunta(pergunta) };
}

export function medidaLegivel(pergunta: PerguntaEmEdicao): MedidaDoItem | null {
  const medida = medidaDaPergunta(pergunta);
  if (medida === null || medida.alvo === null || Number.isFinite(medida.alvo.valor)) return medida;
  return { ...medida, alvo: null };
}

function perguntaParaGravar(emEdicao: PerguntaEmEdicao): ItemDoRoteiroDeVisita {
  const { id, pergunta, marca, sugereAcao, fotoObrigatoria, recomendacaoLigada } = emEdicao;
  return itemComMedida(
    {
      id,
      pergunta: pergunta.trim(),
      tipo: '',
      detalheDoTipo: '',
      marca,
      sugereAcao,
      fotoObrigatoria,
      recomendacaoLigada,
    },
    medidaDaPergunta(emEdicao),
  );
}

export function roteiroParaGravar({ tiposDeResposta, secoes }: RoteiroEmEdicao): ConteudoDoRoteiroDeVisita {
  return {
    tipo: 'roteiro_visita',
    tiposDeResposta,
    secoes: secoes.map(({ id, titulo, perguntas }) => ({
      id,
      titulo: titulo.trim(),
      itens: perguntas.map(perguntaParaGravar),
    })),
  };
}

export function descricaoDaResposta(pergunta: PerguntaEmEdicao): string {
  return textosDoTipo(medidaLegivel(pergunta)).detalheDoTipo;
}

function marcaDaPergunta(pergunta: PerguntaEmEdicao): string {
  const foto = pergunta.fotoObrigatoria === 'sim' ? ['Foto obrigatória'] : [];
  const alvo = medidaLegivel(pergunta)?.alvo ?? null;
  if (alvo === null || pergunta.sugereAcao === 'nao') return foto.join('');
  return [...foto, `Gera ação se ${alvo.sentido === 'minimo' ? '<' : '>'} ${pergunta.alvo.trim()}`].join(' · ');
}

function perguntaTrocada(pergunta: PerguntaEmEdicao, troca: TrocaNaPergunta): PerguntaEmEdicao {
  const trocada = { ...pergunta, ...troca };
  const soOTexto = Object.keys(troca).every((campo) => campo === 'pergunta');
  return soOTexto ? trocada : { ...trocada, marca: marcaDaPergunta(trocada) };
}

export function perguntasDoRoteiro({ secoes }: RoteiroEmEdicao): ReadonlyArray<PerguntaEmEdicao> {
  return secoes.flatMap(({ perguntas }) => perguntas);
}

export function mudarPergunta(roteiro: RoteiroEmEdicao, id: string, troca: TrocaNaPergunta): RoteiroEmEdicao {
  const secoes = roteiro.secoes.map((secao) => ({
    ...secao,
    perguntas: secao.perguntas.map((pergunta) => (pergunta.id === id ? perguntaTrocada(pergunta, troca) : pergunta)),
  }));
  return { ...roteiro, secoes };
}

export function mudarTituloDaSecao(roteiro: RoteiroEmEdicao, id: string, titulo: string): RoteiroEmEdicao {
  return { ...roteiro, secoes: roteiro.secoes.map((secao) => (secao.id === id ? { ...secao, titulo } : secao)) };
}

export function criarSecao(roteiro: RoteiroEmEdicao, id: string): RoteiroEmEdicao {
  return { ...roteiro, secoes: [...roteiro.secoes, { id, titulo: '', perguntas: [] }] };
}

function perguntaNova(id: string): PerguntaEmEdicao {
  return {
    id,
    pergunta: '',
    forma: 'sem_medida',
    unidade: '',
    sentido: 'sem_alvo',
    alvo: '',
    marca: '',
    sugereAcao: 'nao',
    fotoObrigatoria: 'nao',
    recomendacaoLigada: '',
  };
}

export function criarPergunta(roteiro: RoteiroEmEdicao, secaoId: string, id: string): RoteiroEmEdicao {
  const secoes = roteiro.secoes.map((secao) =>
    secao.id === secaoId ? { ...secao, perguntas: [...secao.perguntas, perguntaNova(id)] } : secao,
  );
  return { ...roteiro, secoes };
}

export function tirarSecao(roteiro: RoteiroEmEdicao, id: string): RoteiroEmEdicao {
  return { ...roteiro, secoes: roteiro.secoes.filter((secao) => secao.id !== id) };
}

export function tirarPergunta(roteiro: RoteiroEmEdicao, id: string): RoteiroEmEdicao {
  const secoes = roteiro.secoes.map((secao) => ({
    ...secao,
    perguntas: secao.perguntas.filter((pergunta) => pergunta.id !== id),
  }));
  return { ...roteiro, secoes };
}
