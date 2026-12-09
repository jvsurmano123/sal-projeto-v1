import { esquemaDoConteudoDoPadraoDeTabela, type ConteudoDoPadraoDeTabela } from '@central/contratos';
import { useState } from 'react';
import { BarraDaTabelaPublicada } from './BarraDaTabelaPublicada.tsx';
import { BotoesDaTabela } from './BotoesDaTabela.tsx';
import { RodapeDaTabela } from './RodapeDaTabela.tsx';
import { TabelaEditavelDoPadrao, type ColunaEditavel } from './TabelaEditavelDoPadrao.tsx';
import { chaveDaLinhaNova } from '../dados/chaveDaLinhaNova.ts';
import { usePublicacaoDaTabela } from '../dados/usePublicacaoDaTabela.ts';
import type { ConteudoPublicadoDeTabela, LinhaDeCategoriaDoPadrao } from '../portas.ts';

type PublicadoDeCategorias = Extract<ConteudoPublicadoDeTabela, { readonly tipo: 'categorias' }>;

const SEXO: ReadonlyArray<{ readonly valor: string; readonly rotulo: string }> = [
  { valor: '', rotulo: '—' },
  { valor: 'femea', rotulo: 'Fêmea' },
  { valor: 'macho', rotulo: 'Macho' },
];

const CLASSE: ReadonlyArray<{ readonly valor: string; readonly rotulo: string }> = [
  { valor: '', rotulo: '—' },
  { valor: 'bezerros', rotulo: 'Bezerros' },
  { valor: 'garrotes', rotulo: 'Garrotes' },
  { valor: 'engorda', rotulo: 'Engorda' },
  { valor: 'bezerras', rotulo: 'Bezerras' },
  { valor: 'novilhas_vacas', rotulo: 'Novilhas e vacas' },
];

const TECNICA: ReadonlyArray<{ readonly valor: string; readonly rotulo: string }> = [
  { valor: 'nao', rotulo: 'Não' },
  { valor: 'sim', rotulo: 'Sim' },
];

function sexoDe(valor: string): LinhaDeCategoriaDoPadrao['sexo'] {
  switch (valor) {
    case 'macho':
      return 'macho';
    case 'femea':
      return 'femea';
    default:
      return null;
  }
}

function classeDe(valor: string): LinhaDeCategoriaDoPadrao['classeTamanhoLote'] {
  switch (valor) {
    case 'bezerros':
    case 'garrotes':
    case 'engorda':
    case 'bezerras':
    case 'novilhas_vacas':
      return valor;
    default:
      return null;
  }
}

function numeroDe(valor: string): number | null {
  const numero = Number.parseFloat(valor.replace(',', '.'));
  return Number.isNaN(numero) ? null : numero;
}

const COLUNAS: ReadonlyArray<ColunaEditavel<LinhaDeCategoriaDoPadrao>> = [
  {
    rotulo: 'Código',
    alinhamento: 'esquerda',
    ler: (linha) => linha.codigo,
    escrever: (linha, valor) => ({ ...linha, codigo: valor }),
    opcoes: [],
    selo: () => 'nenhum',
  },
  {
    rotulo: 'Categoria',
    alinhamento: 'esquerda',
    ler: (linha) => linha.nome,
    escrever: (linha, valor) => ({ ...linha, nome: valor }),
    opcoes: [],
    selo: () => 'nenhum',
  },
  {
    rotulo: 'Sexo',
    alinhamento: 'esquerda',
    ler: (linha) => linha.sexo ?? '',
    escrever: (linha, valor) => ({ ...linha, sexo: sexoDe(valor) }),
    opcoes: SEXO,
    selo: () => 'nenhum',
  },
  {
    rotulo: 'UA por cabeça',
    alinhamento: 'direita',
    ler: (linha) => (linha.uaReferencia === null ? '' : String(linha.uaReferencia)),
    escrever: (linha, valor) => ({ ...linha, uaReferencia: numeroDe(valor) }),
    opcoes: [],
    selo: () => 'nenhum',
  },
  {
    rotulo: 'Classe de tamanho',
    alinhamento: 'esquerda',
    ler: (linha) => linha.classeTamanhoLote ?? '',
    escrever: (linha, valor) => ({ ...linha, classeTamanhoLote: classeDe(valor) }),
    opcoes: CLASSE,
    selo: () => 'nenhum',
  },
  {
    rotulo: 'Linha técnica',
    alinhamento: 'esquerda',
    ler: (linha) => (linha.tecnica ? 'sim' : 'nao'),
    escrever: (linha, valor) => ({ ...linha, tecnica: valor === 'sim' }),
    opcoes: TECNICA,
    selo: () => 'nenhum',
  },
];

const LARGURAS = ['w-[16%]', 'w-[24%]', 'w-[12%]', 'w-[14%]', 'w-[22%]', 'w-[12%]'];

const ERRO_DE_CONTEUDO =
  'Confira os campos: código em minúsculas sem espaço, nome preenchido e nenhum código repetido.';

function conteudoValidado(linhas: ReadonlyArray<LinhaDeCategoriaDoPadrao>): ConteudoDoPadraoDeTabela | null {
  const validado = esquemaDoConteudoDoPadraoDeTabela.safeParse({
    tipo: 'categorias',
    categorias: linhas.map((linha) => ({
      codigo: linha.codigo,
      nome: linha.nome,
      sexo: linha.sexo,
      uaReferencia: linha.uaReferencia,
      classeTamanhoLote: linha.classeTamanhoLote,
      tecnica: linha.tecnica,
    })),
  });
  return validado.success ? validado.data : null;
}

export function EditorDasCategorias(props: {
  readonly publicado: PublicadoDeCategorias;
  readonly atualizar: () => void;
}) {
  const [linhas, setLinhas] = useState<ReadonlyArray<LinhaDeCategoriaDoPadrao>>(props.publicado.categorias);
  const [erro, setErro] = useState<string | null>(null);
  const { acao, aviso, publicar } = usePublicacaoDaTabela('categorias', props.publicado.versao, props.atualizar);

  const aoPublicar = () => {
    const conteudo = conteudoValidado(linhas);
    setErro(conteudo === null ? ERRO_DE_CONTEUDO : null);
    if (conteudo !== null) void publicar(conteudo);
  };

  return (
    <div className="flex flex-col gap-4">
      <BarraDaTabelaPublicada
        versao={props.publicado.versao}
        publicadaEm={props.publicado.publicadaEm}
        acao={acao}
        aviso={aviso}
        aoPublicar={aoPublicar}
      />
      <TabelaEditavelDoPadrao
        rotulo="Categorias animais"
        colunas={COLUNAS}
        itens={linhas}
        publicados={props.publicado.categorias}
        larguras={LARGURAS}
        aoMudar={(mudado) => {
          setLinhas((atuais) => atuais.map((linha) => (linha.id === mudado.id ? mudado : linha)));
        }}
      />
      <BotoesDaTabela
        textoAdicionar="Adicionar categoria"
        linhas={linhas}
        aoAdicionar={() => {
          setLinhas((atuais) => [
            ...atuais,
            {
              id: chaveDaLinhaNova(),
              codigo: '',
              nome: '',
              sexo: null,
              uaReferencia: null,
              classeTamanhoLote: null,
              tecnica: false,
            },
          ]);
        }}
        aoRemover={(id) => {
          setLinhas((atuais) => atuais.filter((linha) => linha.id !== id));
        }}
      />
      <RodapeDaTabela
        erro={erro}
        nota="A publicação vale para todas as fazendas e recalcula a UA de referência do rebanho."
      />
    </div>
  );
}
