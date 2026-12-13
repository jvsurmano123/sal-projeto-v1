import { Botao } from '@central/ui';
import { X } from 'lucide-react';
import { useState } from 'react';
import type { ConteudoDosPops, ProcedimentoOperacional } from '@central/dominio';
import { Cartao, Escolha } from '../../comum';
import { CorpoDoPadrao } from '../componentes/CorpoDoPadrao.tsx';
import { TelasDoPop } from '../componentes/TelasDoPop.tsx';
import { TelaDoPadraoDocumental, type EditorDoPadrao } from '../componentes/TelaDoPadraoDocumental.tsx';
import { gravacaoNaBarra } from '../dados/gravacaoNaBarra.ts';
import { motivoParaNaoPublicar } from '../dados/padraoNaTela.ts';
import type { BlocoDoPop } from '../tiposDosEditores.ts';

export const prancheta = 'T-611' as const;

const LIMITE_DO_ROTULO = 20;
const MODULOS_DO_CAMPO = ['Batida', 'Distribuição', 'Estoque', 'Sanitário', 'Rebanho', 'Pasto', 'Tratos'];

function ComRotulo({ texto }: { readonly texto: string }) {
  const corte = texto.indexOf(':');
  if (corte < 0 || corte > LIMITE_DO_ROTULO) return texto;
  return (
    <>
      <strong>{texto.slice(0, corte + 1)}</strong>
      {texto.slice(corte + 1)}
    </>
  );
}

const FORMATOS = ['N', 'I', '• Lista', '1. Passo', 'Foto', 'Vídeo', 'Atenção'] as const;

function BarraDeFormatos(props: { readonly aoEscolher: (formato: string) => void }) {
  return (
    <div role="toolbar" aria-label="Formatação do POP" className="flex flex-wrap gap-1 bg-secondary px-3 py-1">
      {FORMATOS.map((formato) => (
        <button
          key={formato}
          type="button"
          onClick={() => {
            props.aoEscolher(formato);
          }}
          className={`h-10 px-2 text-sm hover:bg-card md:h-9 ${formato === 'Atenção' ? 'text-destructive' : ''} ${formato === 'N' ? 'font-bold' : ''} ${formato === 'I' ? 'italic' : ''}`}
        >
          {formato}
        </button>
      ))}
    </div>
  );
}

function Bloco(props: { readonly bloco: BlocoDoPop; readonly numero: number }) {
  const { bloco } = props;
  if (bloco.tipo === 'atencao') {
    return (
      <p className="border-l-3 border-destructive bg-status-danger-soft p-3 text-sm">
        <ComRotulo texto={bloco.texto} />
      </p>
    );
  }
  if (bloco.tipo === 'texto') {
    return (
      <p className="text-sm leading-5">
        <ComRotulo texto={bloco.texto} />
      </p>
    );
  }
  return (
    <div className="flex gap-3">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-foreground text-sm font-semibold text-background">
        {props.numero}
      </span>
      <div className="flex flex-col gap-2 text-sm">
        <p>{bloco.texto}</p>
        {bloco.foto === '' ? null : (
          <p className="flex h-28 w-48 items-center justify-center bg-secondary text-xs text-muted-foreground">
            {bloco.foto}
          </p>
        )}
      </div>
    </div>
  );
}

type BlocoNumerado = { readonly bloco: BlocoDoPop; readonly numero: number };

function numerar(blocos: ReadonlyArray<BlocoDoPop>): BlocoNumerado[] {
  return blocos.reduce<BlocoNumerado[]>((numerados, bloco) => {
    const anterior = numerados.at(-1)?.numero ?? 0;
    return [...numerados, { bloco, numero: bloco.tipo === 'passo' ? anterior + 1 : anterior }];
  }, []);
}

function Corpo(props: { readonly blocos: ReadonlyArray<BlocoDoPop>; readonly aoFormatar: (formato: string) => void }) {
  return (
    <div className="flex flex-col border border-border bg-card">
      <BarraDeFormatos aoEscolher={props.aoFormatar} />
      <div className="flex flex-col gap-4 p-4 md:p-5">
        {numerar(props.blocos).map(({ bloco, numero }) => (
          <Bloco key={bloco.texto} bloco={bloco} numero={numero} />
        ))}
      </div>
    </div>
  );
}

function Propriedades(props: {
  readonly pop: ProcedimentoOperacional;
  readonly aoMudar: (pop: ProcedimentoOperacional) => void;
}) {
  const { pop } = props;
  return (
    <Cartao>
      <h2 className="font-body text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">Propriedades</h2>
      <Escolha
        rotulo="Módulo do campo"
        valor={pop.moduloDoCampo}
        opcoes={MODULOS_DO_CAMPO.map((valor) => ({ valor, rotulo: valor }))}
        aoMudar={(moduloDoCampo) => {
          props.aoMudar({ ...pop, moduloDoCampo });
        }}
      />
      <div className="flex flex-col gap-1.5">
        <span className="text-rotulo font-medium">Quem vê</span>
        <ul className="flex flex-wrap gap-2">
          {pop.quemVe.map((papel) => (
            <li key={papel}>
              <button
                type="button"
                aria-label={`Remover ${papel}`}
                onClick={() => {
                  props.aoMudar({ ...pop, quemVe: pop.quemVe.filter((outro) => outro !== papel) });
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-[3px] bg-foreground px-2.5 text-[13px] font-medium text-background"
              >
                {papel}
                <X aria-hidden="true" className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-sm">
        <span className="font-medium">Mídia</span>
        <br />
        <span className="text-muted-foreground">{pop.midia === '' ? 'Sem mídia anexada.' : pop.midia}</span>
      </p>
      <p className="text-sm">
        <span className="font-medium">Vínculo</span>
        <br />
        <span className="text-muted-foreground">{pop.vinculo}</span>
      </p>
      <TelasDoPop
        telas={pop.telas ?? []}
        aoMudar={(telas) => {
          props.aoMudar({ ...pop, telas });
        }}
      />
    </Cartao>
  );
}

function comPop(conteudo: ConteudoDosPops, pop: ProcedimentoOperacional): ConteudoDosPops {
  return { ...conteudo, pops: conteudo.pops.map((outro) => (outro.codigo === pop.codigo ? pop : outro)) };
}

function contarAlteracoes(conteudo: ConteudoDosPops, publicado: ConteudoDosPops | null): number {
  return conteudo.pops.filter((pop) => {
    const original = publicado?.pops.find(({ codigo }) => codigo === pop.codigo);
    return original === undefined || JSON.stringify(original) !== JSON.stringify(pop);
  }).length;
}

function AvisoDoRecurso({ recurso }: { readonly recurso: string | null }) {
  if (recurso === null) return null;
  return (
    <p role="status" className="border-l-3 border-status-info bg-status-info-soft p-3 text-[13px] leading-[18px]">
      <span className="font-semibold">{recurso}:</span> ainda não disponível nesta versão da Central. Nada mudou no POP.
    </p>
  );
}

function Editor({ tela, gravacao }: EditorDoPadrao<'pops'>) {
  const [conteudo, setConteudo] = useState(tela.inicial);
  const [recurso, setRecurso] = useState<string | null>(null);
  const pop = conteudo.pops[0];
  const motivo = motivoParaNaoPublicar(conteudo);
  return (
    <CorpoDoPadrao
      codigo={`T-611 POPs › ${pop?.codigo ?? 'sem POP'}`}
      titulo={pop?.titulo ?? 'POPs'}
      documento={tela.documento}
      alteracoes={contarAlteracoes(conteudo, tela.publicado)}
      gravacao={gravacaoNaBarra(gravacao, conteudo)}
      {...(motivo === undefined ? {} : { motivoParaNaoPublicar: motivo })}
    >
      {() =>
        pop === undefined ? (
          <p className="border border-dashed border-muted-foreground bg-secondary p-4 text-sm">
            Nenhum POP publicado ainda.
          </p>
        ) : (
          <>
            <div className="flex justify-end">
              <Botao
                variante="texto"
                onClick={() => {
                  setRecurso('Prévia no celular');
                }}
              >
                Prévia no celular
              </Botao>
            </div>
            <AvisoDoRecurso recurso={recurso} />
            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <Corpo
                blocos={pop.blocos}
                aoFormatar={(formato) => {
                  setRecurso(`Formatação "${formato}"`);
                }}
              />
              <Propriedades
                pop={pop}
                aoMudar={(mudado) => {
                  setConteudo((atual) => comPop(atual, mudado));
                }}
              />
            </div>
          </>
        )
      }
    </CorpoDoPadrao>
  );
}

export function TelaPops() {
  return (
    <TelaDoPadraoDocumental tipo="pops" rotulo="Abrindo o POP…">
      {(editor) => <Editor {...editor} />}
    </TelaDoPadraoDocumental>
  );
}
