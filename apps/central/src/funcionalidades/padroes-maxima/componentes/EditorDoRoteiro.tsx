import type { ConteudoDoRoteiroDeVisita } from '@central/dominio';
import { Botao } from '@central/ui';
import { useEffect, useRef, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { Vazio } from '../../comum';
import { mudancasDoRoteiro } from '../dados/conferenciaDoRoteiro.ts';
import {
  moverPergunta,
  moverSecao,
  nomeDaPergunta,
  nomeDaSecao,
  ondeFicou,
  podeMover,
  soltarPergunta,
  soltarSecao,
  type Passo,
} from '../dados/ordemDoRoteiro.ts';
import {
  criarPergunta,
  criarSecao,
  mudarPergunta,
  mudarTituloDaSecao,
  perguntasDoRoteiro,
  roteiroParaGravar,
  tirarPergunta,
  tirarSecao,
  type RoteiroEmEdicao,
} from '../dados/roteiroEmEdicao.ts';
import type { EdicaoDoRoteiro } from '../dados/useRoteiroEmEdicao.ts';
import { idDoBotaoDeOrdem } from './BotoesDeOrdem.tsx';
import type { ModoDoPadrao } from './CorpoDoPadrao.tsx';
import { PainelDaPergunta, type FocoDoPainel } from './PainelDaPergunta.tsx';
import { SecaoDoEditor, type AcoesDaLista } from './SecaoDoEditor.tsx';

type Escolha = { readonly id: string; readonly foco: FocoDoPainel };

function useFocoDepoisDeMudar(roteiro: RoteiroEmEdicao) {
  const pendente = useRef<(() => HTMLElement | null) | null>(null);
  useEffect(() => {
    pendente.current?.()?.focus();
    pendente.current = null;
  }, [roteiro]);
  return (achar: () => HTMLElement | null) => {
    pendente.current = achar;
  };
}

function useOrdem(edicao: EdicaoDoRoteiro) {
  const { roteiro, mudar } = edicao;
  const [anuncio, setAnuncio] = useState('');
  const pego = useRef<string | null>(null);
  const focarDepois = useFocoDepoisDeMudar(roteiro);
  const aplicar = (novo: RoteiroEmEdicao, id: string) => {
    if (novo === roteiro) return;
    mudar(novo);
    setAnuncio(ondeFicou(novo, id));
  };
  return {
    anuncio,
    focarDepois,
    aoMover: (id: string, passo: Passo) => {
      focarDepois(() => document.getElementById(idDoBotaoDeOrdem(id, passo)));
      const ehSecao = roteiro.secoes.some((secao) => secao.id === id);
      aplicar(ehSecao ? moverSecao(roteiro, id, passo) : moverPergunta(roteiro, id, passo), id);
    },
    arrasto: {
      aoPegar: (id: string) => {
        pego.current = id;
      },
      aoLargar: () => {
        pego.current = null;
      },
      aoSoltar: (sobreId: string) => {
        const id = pego.current;
        pego.current = null;
        if (id === null || id === sobreId) return;
        const ehSecao = roteiro.secoes.some((secao) => secao.id === id);
        aplicar(ehSecao ? soltarSecao(roteiro, id, sobreId) : soltarPergunta(roteiro, id, sobreId), id);
      },
    },
  };
}

function useAcoesDoEditor(edicao: EdicaoDoRoteiro, publicado: ConteudoDoRoteiroDeVisita | null, modo: ModoDoPadrao) {
  const { gestao } = useCasosDeUso();
  const { roteiro, mudar, tirar } = edicao;
  const [escolha, setEscolha] = useState<Escolha>({ id: perguntasDoRoteiro(roteiro)[0]?.id ?? '', foco: 'nenhum' });
  const { anuncio, focarDepois, aoMover, arrasto } = useOrdem(edicao);
  const acoes: AcoesDaLista = {
    modo,
    escolhida: escolha.id,
    mudadas: mudancasDoRoteiro(roteiroParaGravar(roteiro), publicado).perguntas,
    arrasto,
    aoMover,
    podeMover: (id, passo) => podeMover(roteiro, id, passo),
    aoEscolher: (id) => {
      setEscolha({ id, foco: 'painel' });
    },
    aoCriarPergunta: (secaoId) => {
      const id = `pergunta-${gestao.novoId()}`;
      mudar(criarPergunta(roteiro, secaoId, id));
      setEscolha({ id, foco: 'pergunta' });
    },
    aoMudarTitulo: (secaoId, titulo) => {
      mudar(mudarTituloDaSecao(roteiro, secaoId, titulo));
    },
    aoTirarSecao: (secaoId) => {
      const secao = roteiro.secoes.find(({ id }) => id === secaoId);
      if (secao === undefined) return;
      tirar(tirarSecao(roteiro, secaoId), `Seção "${nomeDaSecao(secao)}" fora do roteiro.`);
    },
  };
  const aoCriarSecao = () => {
    const id = `secao-${gestao.novoId()}`;
    focarDepois(() => document.querySelector<HTMLInputElement>(`[data-secao="${id}"]`));
    mudar(criarSecao(roteiro, id));
  };
  return { acoes, anuncio, escolha, aoCriarSecao };
}

export function EditorDoRoteiro(props: {
  readonly edicao: EdicaoDoRoteiro;
  readonly publicado: ConteudoDoRoteiroDeVisita | null;
  readonly modo: ModoDoPadrao;
}) {
  const { edicao, modo } = props;
  const { roteiro, mudar, tirar } = edicao;
  const { acoes, anuncio, escolha, aoCriarSecao } = useAcoesDoEditor(edicao, props.publicado, modo);
  const atual = perguntasDoRoteiro(roteiro).find(({ id }) => id === escolha.id);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-3">
        {roteiro.secoes.length === 0 ? (
          <Vazio titulo="O roteiro está vazio">Crie a primeira seção e, dentro dela, as perguntas da visita.</Vazio>
        ) : (
          <ul aria-label="Seções e perguntas do roteiro" className="border border-border bg-card">
            {roteiro.secoes.map((secao) => (
              <SecaoDoEditor key={secao.id} secao={secao} acoes={acoes} />
            ))}
          </ul>
        )}
        {modo === 'rascunho' ? (
          <Botao variante="secundario" className="h-11 self-start" onClick={aoCriarSecao}>
            Nova seção
          </Botao>
        ) : null}
        <p role="status" className="sr-only">
          {anuncio}
        </p>
      </div>
      {atual === undefined ? null : (
        <PainelDaPergunta
          key={atual.id}
          pergunta={atual}
          modo={modo}
          foco={escolha.foco}
          aoEditar={(troca) => {
            mudar(mudarPergunta(roteiro, atual.id, troca));
          }}
          aoTirar={() => {
            tirar(tirarPergunta(roteiro, atual.id), `Pergunta "${nomeDaPergunta(atual)}" fora do roteiro.`);
          }}
        />
      )}
    </div>
  );
}
