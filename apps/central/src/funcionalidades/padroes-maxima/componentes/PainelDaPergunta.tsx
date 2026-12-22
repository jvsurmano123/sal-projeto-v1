import { textoDoAlvo } from '@central/dominio';
import { Botao } from '@central/ui';
import { useEffect, useRef } from 'react';
import { Entrada, Escolha, Marcador } from '../../comum';
import { errosDaPergunta, type ErrosDaPergunta } from '../dados/conferenciaDoRoteiro.ts';
import {
  ESCOLHAS_DO_ALVO,
  FORMAS_DA_RESPOSTA,
  medidaLegivel,
  type PerguntaEmEdicao,
  type TrocaNaPergunta,
} from '../dados/roteiroEmEdicao.ts';
import type { ModoDoPadrao } from './CorpoDoPadrao.tsx';

export type FocoDoPainel = 'nenhum' | 'painel' | 'pergunta';

const TAMANHO_DA_PERGUNTA = 2000;
const TAMANHO_DA_UNIDADE = 40;

const ROTULO_DA_FORMA: Readonly<Record<PerguntaEmEdicao['forma'], string>> = {
  sem_medida: 'Ok, Atenção ou Problema',
  numero: 'Número',
  escala: 'Escala de 0 a 5',
  por_pasto: 'Número por pasto',
};

const ROTULO_DO_ALVO: Readonly<Record<PerguntaEmEdicao['sentido'], string>> = {
  sem_alvo: 'Sem alvo',
  minimo: 'Esse valor ou mais',
  maximo: 'Esse valor ou menos',
};

const SEM_ERROS: ErrosDaPergunta = { pergunta: undefined, unidade: undefined, alvo: undefined };

type PropsDosCampos = {
  readonly pergunta: PerguntaEmEdicao;
  readonly erros: ErrosDaPergunta;
  readonly aoEditar: (troca: TrocaNaPergunta) => void;
};

function CamposDoAlvo({ pergunta, erros, aoEditar }: PropsDosCampos) {
  const alvo = textoDoAlvo(medidaLegivel(pergunta));
  return (
    <>
      <Escolha
        rotulo="Alvo"
        valor={pergunta.sentido}
        opcoes={ESCOLHAS_DO_ALVO.map((valor) => ({ valor, rotulo: ROTULO_DO_ALVO[valor] }))}
        aoMudar={(escolhido) => {
          aoEditar({ sentido: ESCOLHAS_DO_ALVO.find((sentido) => sentido === escolhido) ?? 'sem_alvo' });
        }}
      />
      {pergunta.sentido === 'sem_alvo' ? null : (
        <Entrada
          rotulo="Valor do alvo"
          inputMode="decimal"
          valor={pergunta.alvo}
          erro={erros.alvo}
          aoMudar={(digitado) => {
            aoEditar({ alvo: digitado });
          }}
        />
      )}
      <p className="text-[13px] leading-5 text-muted-foreground">
        {alvo ?? 'Sem alvo, a tela não sugere situação nem ação.'}
      </p>
    </>
  );
}

function CamposDaMedida(props: PropsDosCampos) {
  const { pergunta, erros, aoEditar } = props;
  return (
    <>
      <Escolha
        rotulo="Tipo de resposta"
        valor={pergunta.forma}
        opcoes={FORMAS_DA_RESPOSTA.map((valor) => ({ valor, rotulo: ROTULO_DA_FORMA[valor] }))}
        aoMudar={(escolhida) => {
          aoEditar({ forma: FORMAS_DA_RESPOSTA.find((forma) => forma === escolhida) ?? 'sem_medida' });
        }}
      />
      {pergunta.forma === 'numero' || pergunta.forma === 'por_pasto' ? (
        <Entrada
          rotulo="Unidade"
          maxLength={TAMANHO_DA_UNIDADE}
          valor={pergunta.unidade}
          erro={erros.unidade}
          aoMudar={(unidade) => {
            aoEditar({ unidade });
          }}
        />
      ) : null}
      {pergunta.forma === 'sem_medida' ? null : <CamposDoAlvo {...props} />}
    </>
  );
}

function CamposDaPergunta(props: PropsDosCampos) {
  const { pergunta, erros, aoEditar } = props;
  return (
    <>
      <Entrada
        rotulo="Pergunta"
        maxLength={TAMANHO_DA_PERGUNTA}
        valor={pergunta.pergunta}
        erro={erros.pergunta}
        aoMudar={(texto) => {
          aoEditar({ pergunta: texto });
        }}
      />
      <CamposDaMedida {...props} />
      <Marcador
        rotulo="Sugere ação quando fora do alvo"
        checked={pergunta.sugereAcao === 'sim'}
        aoMudar={(marcado) => {
          aoEditar({ sugereAcao: marcado ? 'sim' : 'nao' });
        }}
      />
      <Marcador
        rotulo="Foto obrigatória"
        checked={pergunta.fotoObrigatoria === 'sim'}
        aoMudar={(marcado) => {
          aoEditar({ fotoObrigatoria: marcado ? 'sim' : 'nao' });
        }}
      />
      <p className="text-xs text-muted-foreground">
        {pergunta.recomendacaoLigada === ''
          ? 'Sem recomendação ligada (T-610).'
          : `Recomendação ligada: "${pergunta.recomendacaoLigada}" (T-610)`}
      </p>
    </>
  );
}

export function PainelDaPergunta(props: {
  readonly pergunta: PerguntaEmEdicao;
  readonly modo: ModoDoPadrao;
  readonly foco: FocoDoPainel;
  readonly aoEditar: (troca: TrocaNaPergunta) => void;
  readonly aoTirar: () => void;
}) {
  const { pergunta, modo, foco } = props;
  const painel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (foco === 'painel') painel.current?.focus();
    if (foco === 'pergunta') painel.current?.querySelector('input')?.focus();
  }, [foco]);
  return (
    <section
      ref={painel}
      tabIndex={-1}
      aria-label="Pergunta selecionada"
      className="flex min-w-0 scroll-mt-4 flex-col gap-3 border border-border bg-card p-4 md:p-5 lg:sticky lg:top-4"
    >
      <h2 className="font-body text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        Pergunta selecionada
      </h2>
      <fieldset disabled={modo === 'publicado'} className="flex min-w-0 flex-col gap-3">
        <CamposDaPergunta
          pergunta={pergunta}
          erros={modo === 'publicado' ? SEM_ERROS : errosDaPergunta(pergunta)}
          aoEditar={props.aoEditar}
        />
      </fieldset>
      {modo === 'publicado' ? null : (
        <Botao variante="secundario" className="h-11 self-start" onClick={props.aoTirar}>
          Tirar do roteiro
        </Botao>
      )}
    </section>
  );
}
