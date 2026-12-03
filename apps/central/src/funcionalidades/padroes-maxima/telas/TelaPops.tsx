import { Botao } from '@central/ui';
import { X } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MolduraDaPagina } from '../../casca';
import { Cartao, ConteudoDaLeitura, Escolha, useLeitura } from '../../comum';
import { AvisoNadaGravado, useNadaGravado } from '../componentes/AvisoNadaGravado.tsx';
import { CorpoDoPadrao } from '../componentes/CorpoDoPadrao.tsx';
import type { BlocoDoPop, PopDeExemplo } from '../tiposDosEditores.ts';

export const prancheta = 'T-611' as const;

const LIMITE_DO_ROTULO = 20;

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

function Propriedades(props: { readonly exemplo: PopDeExemplo }) {
  const [modulo, setModulo] = useState(props.exemplo.moduloDoCampo);
  const [quemVe, setQuemVe] = useState(props.exemplo.quemVe);
  return (
    <Cartao>
      <h2 className="font-body text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">Propriedades</h2>
      <Escolha
        rotulo="Módulo do campo"
        valor={modulo}
        opcoes={props.exemplo.modulosDoCampo.map((valor) => ({ valor, rotulo: valor }))}
        aoMudar={setModulo}
      />
      <div className="flex flex-col gap-1.5">
        <span className="text-rotulo font-medium">Quem vê</span>
        <ul className="flex flex-wrap gap-2">
          {quemVe.map((papel) => (
            <li key={papel}>
              <button
                type="button"
                aria-label={`Remover ${papel}`}
                onClick={() => {
                  setQuemVe((atuais) => atuais.filter((outro) => outro !== papel));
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
        <span className="text-muted-foreground">{props.exemplo.midia}</span>
      </p>
      <p className="text-sm">
        <span className="font-medium">Vínculo</span>
        <br />
        <span className="text-muted-foreground">{props.exemplo.vinculo}</span>
      </p>
    </Cartao>
  );
}

function Editor({ exemplo }: { readonly exemplo: PopDeExemplo }) {
  const aviso = useNadaGravado();
  return (
    <CorpoDoPadrao
      codigo={`T-611 POPs › ${exemplo.codigo}`}
      titulo={exemplo.titulo}
      documento={exemplo.documento}
      alteracoes={exemplo.documento.alteracoesIniciais}
    >
      {() => (
        <>
          <div className="flex justify-end">
            <Botao
              variante="texto"
              onClick={() => {
                aviso.registrar('Prévia no celular pedida');
              }}
            >
              Prévia no celular
            </Botao>
          </div>
          <AvisoNadaGravado acao={aviso.acao} />
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Corpo
              blocos={exemplo.blocos}
              aoFormatar={(formato) => {
                aviso.registrar(`Formatação "${formato}" pedida`);
              }}
            />
            <Propriedades exemplo={exemplo} />
          </div>
        </>
      )}
    </CorpoDoPadrao>
  );
}

export function TelaPops() {
  const { exemplos } = useCasosDeUso();
  const leitura = useLeitura(exemplos.padroes.lerPop);
  return (
    <MolduraDaPagina>
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo o POP…">
        {(exemplo) => <Editor exemplo={exemplo} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
