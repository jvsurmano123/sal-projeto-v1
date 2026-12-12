import type { ComparacaoDaTelaDeRotina, LadoDoConflitoDaTelaDeRotina } from '@central/aplicacao';
import { Botao, CampoDeTexto } from '@central/ui';
import { Info } from 'lucide-react';
import { useState } from 'react';
import { inteiroPtBr } from '../../cliente/index.ts';

function Lado(props: { readonly lado: LadoDoConflitoDaTelaDeRotina }) {
  const { lado } = props;
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2 p-4 lg:p-5">
      <h4 className="text-[13px] leading-4 font-semibold text-muted-foreground">{lado.titulo}</h4>
      <p className="flex items-baseline gap-2">
        <span className="text-3xl leading-9 font-semibold text-foreground tabular-nums">{lado.sacos}</span>
        <span className="text-sm text-muted-foreground">sacos · {inteiroPtBr(lado.kg)} kg</span>
      </p>
      <ul className="flex flex-col gap-1 text-sm leading-5 text-foreground">
        {lado.linhas.map((linha) => (
          <li key={linha}>{linha}</li>
        ))}
      </ul>
    </div>
  );
}

function BotoesDaDecisao(props: {
  readonly sacosDoAparelho: number;
  readonly sacosDoSistema: number;
  readonly motivo: string;
  readonly podeDecidir: 'sim' | 'nao';
  readonly aoDecidir: (decisao: 'aprovado' | 'rejeitado', motivo: string) => void;
  readonly aoAjustar: (() => void) | undefined;
}) {
  const aoAjustar = props.aoAjustar;
  return (
    <div className="flex flex-wrap justify-end gap-2">
      {aoAjustar === undefined ? null : (
        <Botao variante="secundario" onClick={aoAjustar}>
          Ajustar valor…
        </Botao>
      )}
      <Botao
        variante="secundario"
        disabled={props.podeDecidir !== 'sim'}
        onClick={() => {
          props.aoDecidir('rejeitado', props.motivo);
        }}
      >
        Manter os {props.sacosDoSistema} do sistema
      </Botao>
      <Botao
        disabled={props.podeDecidir !== 'sim'}
        onClick={() => {
          props.aoDecidir('aprovado', props.motivo);
        }}
      >
        Aceitar os {props.sacosDoAparelho} do aparelho
      </Botao>
    </div>
  );
}

export function PainelDaComparacao(props: {
  readonly comparacao: ComparacaoDaTelaDeRotina;
  readonly aoDecidir: (decisao: 'aprovado' | 'rejeitado', motivo: string) => void;
  readonly aoAjustar?: (() => void) | undefined;
}) {
  const { comparacao } = props;
  const [motivo, setMotivo] = useState('');
  const { aparelho, sistema } = comparacao;
  const diferencaSacos = Math.abs(aparelho.sacos - sistema.sacos);
  const faltaMotivo = motivo.trim() === '';
  const diferencaKg = Math.abs(aparelho.kg - sistema.kg);
  return (
    <section aria-label="Comparação do conflito" className="flex flex-col border border-border bg-card">
      <header className="flex flex-col gap-1 border-b border-border p-4 lg:p-5">
        <p className="text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
          {comparacao.sobretitulo}
        </p>
        <h3 className="text-lg leading-6 font-semibold text-foreground">{comparacao.titulo}</h3>
      </header>
      <div className="flex flex-col divide-y divide-border lg:flex-row lg:divide-x lg:divide-y-0">
        <Lado lado={aparelho} />
        <Lado lado={sistema} />
      </div>
      <p className="flex items-start gap-2 bg-status-info-soft px-4 py-3 text-sm leading-5 text-status-info lg:px-5">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>
          Diferença de {diferencaSacos} sacos ({inteiroPtBr(diferencaKg)} kg). {comparacao.explicacao}
        </span>
      </p>
      <div className="flex flex-col gap-3 p-4 lg:p-5">
        <CampoDeTexto
          rotulo="Motivo da decisão (fica no histórico)"
          placeholder="Ex.: confirmei com o Zé por telefone"
          value={motivo}
          onChange={(evento) => {
            setMotivo(evento.target.value);
          }}
        />
        <BotoesDaDecisao
          sacosDoAparelho={aparelho.sacos}
          sacosDoSistema={sistema.sacos}
          motivo={motivo}
          podeDecidir={faltaMotivo ? 'nao' : 'sim'}
          aoDecidir={props.aoDecidir}
          aoAjustar={props.aoAjustar}
        />
        {faltaMotivo ? (
          <p className="text-[13px] leading-[18px] text-muted-foreground">Escreva o motivo para liberar a decisão.</p>
        ) : null}
        <p className="text-[13px] leading-[18px] text-muted-foreground">{comparacao.quemDecide}</p>
      </div>
    </section>
  );
}
