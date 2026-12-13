import { esquemaDoConteudoDoPadraoDeTabela, type ConteudoDoPadraoDeTabela } from '@central/contratos';
import { useState } from 'react';
import { BarraDaTabelaPublicada } from './BarraDaTabelaPublicada.tsx';
import { BotoesDaTabela } from './BotoesDaTabela.tsx';
import { RodapeDaTabela } from './RodapeDaTabela.tsx';
import { TabelaEditavelDoPadrao, type ColunaEditavel } from './TabelaEditavelDoPadrao.tsx';
import { chaveDaLinhaNova } from '../dados/chaveDaLinhaNova.ts';
import { usePublicacaoDaTabela } from '../dados/usePublicacaoDaTabela.ts';
import type { ConteudoPublicadoDeTabela, LinhaDeInsumoDoPadrao } from '../portas.ts';

type PublicadoDeInsumos = Extract<ConteudoPublicadoDeTabela, { readonly tipo: 'insumos' }>;

const TIPO: ReadonlyArray<{ readonly valor: string; readonly rotulo: string }> = [
  { valor: 'nucleo', rotulo: 'Núcleo' },
  { valor: 'ingrediente', rotulo: 'Ingrediente' },
  { valor: 'pastagem', rotulo: 'Pastagem' },
  { valor: 'sanidade', rotulo: 'Sanidade' },
  { valor: 'dieta', rotulo: 'Dieta' },
];

const ERRO_DE_CONTEUDO =
  'Confira os campos: código em minúsculas sem espaço, nome preenchido, tipo escolhido e nenhum código repetido.';

function tipoDe(valor: string): LinhaDeInsumoDoPadrao['tipo'] {
  switch (valor) {
    case 'ingrediente':
    case 'pastagem':
    case 'sanidade':
    case 'dieta':
      return valor;
    default:
      return 'nucleo';
  }
}

function prazoDe(valor: string): number | null {
  const numero = Number.parseInt(valor, 10);
  return Number.isNaN(numero) ? null : numero;
}

const COLUNAS: ReadonlyArray<ColunaEditavel<LinhaDeInsumoDoPadrao>> = [
  {
    rotulo: 'Código',
    alinhamento: 'esquerda',
    ler: (linha) => linha.codigo,
    escrever: (linha, valor) => ({ ...linha, codigo: valor }),
    opcoes: [],
    selo: () => 'nenhum',
  },
  {
    rotulo: 'Insumo',
    alinhamento: 'esquerda',
    ler: (linha) => linha.nome,
    escrever: (linha, valor) => ({ ...linha, nome: valor }),
    opcoes: [],
    selo: () => 'nenhum',
  },
  {
    rotulo: 'Tipo',
    alinhamento: 'esquerda',
    ler: (linha) => linha.tipo,
    escrever: (linha, valor) => ({ ...linha, tipo: tipoDe(valor) }),
    opcoes: TIPO,
    selo: () => 'nenhum',
  },
  {
    rotulo: 'Prazo de entrega (dias)',
    alinhamento: 'direita',
    ler: (linha) => (linha.prazoEntregaDias === null ? '' : String(linha.prazoEntregaDias)),
    escrever: (linha, valor) => ({ ...linha, prazoEntregaDias: prazoDe(valor) }),
    opcoes: [],
    selo: () => 'nenhum',
  },
];

const LARGURAS = ['w-[26%]', 'w-[38%]', 'w-[20%]', 'w-[16%]'];

function conteudoValidado(linhas: ReadonlyArray<LinhaDeInsumoDoPadrao>): ConteudoDoPadraoDeTabela | null {
  const validado = esquemaDoConteudoDoPadraoDeTabela.safeParse({
    tipo: 'insumos',
    insumos: linhas.map((linha) => ({
      codigo: linha.codigo,
      nome: linha.nome,
      tipo: linha.tipo,
      prazoEntregaDias: linha.prazoEntregaDias,
    })),
  });
  return validado.success ? validado.data : null;
}

export function EditorDosInsumos(props: { readonly publicado: PublicadoDeInsumos; readonly atualizar: () => void }) {
  const [linhas, setLinhas] = useState<ReadonlyArray<LinhaDeInsumoDoPadrao>>(props.publicado.insumos);
  const [erro, setErro] = useState<string | null>(null);
  const { acao, aviso, publicar } = usePublicacaoDaTabela('insumos', props.publicado.versao, props.atualizar);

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
        rotulo="Insumos e embalagens"
        colunas={COLUNAS}
        itens={linhas}
        publicados={props.publicado.insumos}
        larguras={LARGURAS}
        aoMudar={(mudado) => {
          setLinhas((atuais) => atuais.map((linha) => (linha.id === mudado.id ? mudado : linha)));
        }}
      />
      <BotoesDaTabela
        textoAdicionar="Adicionar insumo"
        linhas={linhas}
        aoAdicionar={() => {
          setLinhas((atuais) => [
            ...atuais,
            { id: chaveDaLinhaNova(), codigo: '', nome: '', tipo: 'nucleo', prazoEntregaDias: null },
          ]);
        }}
        aoRemover={(id) => {
          setLinhas((atuais) => atuais.filter((linha) => linha.id !== id));
        }}
      />
      <RodapeDaTabela
        erro={erro}
        nota="A publicação vale para todas as fazendas: o estoque cadastra insumo novo por este catálogo, e o insumo que a fazenda já tem continua como está."
      />
    </div>
  );
}
