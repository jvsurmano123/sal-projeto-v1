import { esquemaDoConteudoDoPadraoDeTabela, type ConteudoDoPadraoDeTabela } from '@central/contratos';
import { useState } from 'react';
import { BarraDaTabelaPublicada } from './BarraDaTabelaPublicada.tsx';
import { BotoesDaTabela } from './BotoesDaTabela.tsx';
import { RodapeDaTabela } from './RodapeDaTabela.tsx';
import { TabelaEditavelDoPadrao, type ColunaEditavel } from './TabelaEditavelDoPadrao.tsx';
import { chaveDaLinhaNova } from '../dados/chaveDaLinhaNova.ts';
import { usePublicacaoDaTabela } from '../dados/usePublicacaoDaTabela.ts';
import type { ConteudoPublicadoDeTabela, LinhaDeCausaDoPadrao, LinhaDeRacaDoPadrao } from '../portas.ts';

type PublicadoDeCausas = Extract<ConteudoPublicadoDeTabela, { readonly tipo: 'causas_morte' }>;
type PublicadoDeRacas = Extract<ConteudoPublicadoDeTabela, { readonly tipo: 'racas' }>;

const GRUPO: ReadonlyArray<{ readonly valor: string; readonly rotulo: string }> = [
  { valor: 'doenca', rotulo: 'Doença' },
  { valor: 'intoxicacao', rotulo: 'Intoxicação' },
  { valor: 'nutricional', rotulo: 'Nutricional' },
  { valor: 'reproducao', rotulo: 'Reprodução' },
  { valor: 'acidente', rotulo: 'Acidente' },
  { valor: 'outros', rotulo: 'Outros' },
];

const SIM_NAO: ReadonlyArray<{ readonly valor: string; readonly rotulo: string }> = [
  { valor: 'nao', rotulo: 'Não' },
  { valor: 'sim', rotulo: 'Sim' },
];

const ERRO_DE_CONTEUDO =
  'Confira os campos: código em minúsculas sem espaço, nome preenchido e nenhum código repetido.';

function grupoDe(valor: string): LinhaDeCausaDoPadrao['grupo'] {
  switch (valor) {
    case 'doenca':
    case 'intoxicacao':
    case 'nutricional':
    case 'reproducao':
    case 'acidente':
      return valor;
    default:
      return 'outros';
  }
}

const COLUNAS_DE_CAUSA: ReadonlyArray<ColunaEditavel<LinhaDeCausaDoPadrao>> = [
  {
    rotulo: 'Código',
    alinhamento: 'esquerda',
    ler: (linha) => linha.codigo,
    escrever: (linha, valor) => ({ ...linha, codigo: valor }),
    opcoes: [],
    selo: () => 'nenhum',
  },
  {
    rotulo: 'Causa de morte',
    alinhamento: 'esquerda',
    ler: (linha) => linha.nome,
    escrever: (linha, valor) => ({ ...linha, nome: valor }),
    opcoes: [],
    selo: () => 'nenhum',
  },
  {
    rotulo: 'Grupo',
    alinhamento: 'esquerda',
    ler: (linha) => linha.grupo,
    escrever: (linha, valor) => ({ ...linha, grupo: grupoDe(valor) }),
    opcoes: GRUPO,
    selo: () => 'nenhum',
  },
  {
    rotulo: 'Exige descrição',
    alinhamento: 'esquerda',
    ler: (linha) => (linha.exigeDescricao ? 'sim' : 'nao'),
    escrever: (linha, valor) => ({ ...linha, exigeDescricao: valor === 'sim' }),
    opcoes: SIM_NAO,
    selo: () => 'nenhum',
  },
];

const COLUNAS_DE_RACA: ReadonlyArray<ColunaEditavel<LinhaDeRacaDoPadrao>> = [
  {
    rotulo: 'Código',
    alinhamento: 'esquerda',
    ler: (linha) => linha.codigo,
    escrever: (linha, valor) => ({ ...linha, codigo: valor }),
    opcoes: [],
    selo: () => 'nenhum',
  },
  {
    rotulo: 'Raça',
    alinhamento: 'esquerda',
    ler: (linha) => linha.nome,
    escrever: (linha, valor) => ({ ...linha, nome: valor }),
    opcoes: [],
    selo: () => 'nenhum',
  },
];

function causasValidadas(linhas: ReadonlyArray<LinhaDeCausaDoPadrao>): ConteudoDoPadraoDeTabela | null {
  const validado = esquemaDoConteudoDoPadraoDeTabela.safeParse({
    tipo: 'causas_morte',
    causasMorte: linhas.map((linha) => ({
      codigo: linha.codigo,
      nome: linha.nome,
      grupo: linha.grupo,
      exigeDescricao: linha.exigeDescricao,
    })),
  });
  return validado.success ? validado.data : null;
}

function racasValidadas(linhas: ReadonlyArray<LinhaDeRacaDoPadrao>): ConteudoDoPadraoDeTabela | null {
  const validado = esquemaDoConteudoDoPadraoDeTabela.safeParse({
    tipo: 'racas',
    racas: linhas.map((linha) => ({ codigo: linha.codigo, nome: linha.nome })),
  });
  return validado.success ? validado.data : null;
}

export function EditorDasCausas(props: { readonly publicado: PublicadoDeCausas; readonly atualizar: () => void }) {
  const [linhas, setLinhas] = useState<ReadonlyArray<LinhaDeCausaDoPadrao>>(props.publicado.causasMorte);
  const [erro, setErro] = useState<string | null>(null);
  const { acao, aviso, publicar } = usePublicacaoDaTabela('causas_morte', props.publicado.versao, props.atualizar);

  const aoPublicar = () => {
    const conteudo = causasValidadas(linhas);
    if (conteudo === null) {
      setErro(ERRO_DE_CONTEUDO);
      return;
    }
    setErro(null);
    void publicar(conteudo);
  };

  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-display text-titulo-2 font-semibold text-foreground">Causas de morte</h2>
      <BarraDaTabelaPublicada
        versao={props.publicado.versao}
        publicadaEm={props.publicado.publicadaEm}
        acao={acao}
        aviso={aviso}
        aoPublicar={aoPublicar}
      />
      <TabelaEditavelDoPadrao
        rotulo="Causas de morte"
        colunas={COLUNAS_DE_CAUSA}
        itens={linhas}
        publicados={props.publicado.causasMorte}
        larguras={['w-[16%]', 'w-[44%]', 'w-[22%]', 'w-[18%]']}
        aoMudar={(mudado) => {
          setLinhas((atuais) => atuais.map((linha) => (linha.id === mudado.id ? mudado : linha)));
        }}
      />
      <BotoesDaTabela
        textoAdicionar="Adicionar causa"
        linhas={linhas}
        aoAdicionar={() => {
          setLinhas((atuais) => [
            ...atuais,
            { id: chaveDaLinhaNova(), codigo: '', nome: '', grupo: 'outros', exigeDescricao: false },
          ]);
        }}
        aoRemover={(id) => {
          setLinhas((atuais) => atuais.filter((linha) => linha.id !== id));
        }}
      />
      <RodapeDaTabela
        erro={erro}
        nota="A publicação vale para todas as fazendas; o histórico de mortes continua com o código que já usava."
      />
    </section>
  );
}

export function EditorDasRacas(props: { readonly publicado: PublicadoDeRacas; readonly atualizar: () => void }) {
  const [linhas, setLinhas] = useState<ReadonlyArray<LinhaDeRacaDoPadrao>>(props.publicado.racas);
  const [erro, setErro] = useState<string | null>(null);
  const { acao, aviso, publicar } = usePublicacaoDaTabela('racas', props.publicado.versao, props.atualizar);

  const aoPublicar = () => {
    const conteudo = racasValidadas(linhas);
    if (conteudo === null) {
      setErro(ERRO_DE_CONTEUDO);
      return;
    }
    setErro(null);
    void publicar(conteudo);
  };

  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-display text-titulo-2 font-semibold text-foreground">Raças</h2>
      <BarraDaTabelaPublicada
        versao={props.publicado.versao}
        publicadaEm={props.publicado.publicadaEm}
        acao={acao}
        aviso={aviso}
        aoPublicar={aoPublicar}
      />
      <TabelaEditavelDoPadrao
        rotulo="Raças"
        colunas={COLUNAS_DE_RACA}
        itens={linhas}
        publicados={props.publicado.racas}
        larguras={['w-[30%]', 'w-[70%]']}
        aoMudar={(mudado) => {
          setLinhas((atuais) => atuais.map((linha) => (linha.id === mudado.id ? mudado : linha)));
        }}
      />
      <BotoesDaTabela
        textoAdicionar="Adicionar raça"
        linhas={linhas}
        aoAdicionar={() => {
          setLinhas((atuais) => [...atuais, { id: chaveDaLinhaNova(), codigo: '', nome: '' }]);
        }}
        aoRemover={(id) => {
          setLinhas((atuais) => atuais.filter((linha) => linha.id !== id));
        }}
      />
      <RodapeDaTabela
        erro={erro}
        nota="As raças da fazenda continuam separadas: esta lista é a referência da Máxima."
      />
    </section>
  );
}
