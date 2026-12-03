import { Check } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MolduraDaPagina } from '../../casca';
import { Cartao, ConteudoDaLeitura, useLeitura } from '../../comum';
import { CelulaEditavel } from '../componentes/CelulaEditavel.tsx';
import { CorpoDoPadrao } from '../componentes/CorpoDoPadrao.tsx';
import type { LinhaDeTempo, PesoDaNota, SaudeDeExemplo } from '../tiposDosEditores.ts';

export const prancheta = 'T-608' as const;

const CORES = ['bg-status-ok', 'bg-status-warning', 'bg-status-info', 'bg-status-conflict'];

function somar(pesos: ReadonlyArray<PesoDaNota>): number {
  return pesos.reduce((soma, { percentual }) => soma + percentual, 0);
}

function Pesos(props: {
  readonly pesos: ReadonlyArray<PesoDaNota>;
  readonly aoMudar: (id: string, percentual: number) => void;
}) {
  const soma = somar(props.pesos);
  return (
    <Cartao
      titulo="Pesos da nota de saúde (0–100)"
      acao={
        <p role="status" className={`text-sm font-semibold ${soma === 100 ? 'text-status-ok' : 'text-status-danger'}`}>
          {soma === 100 ? <Check aria-hidden="true" className="mr-1 inline size-4" /> : null}
          {soma === 100 ? 'Soma 100%' : `Soma ${String(soma)}%: ajuste para fechar 100%`}
        </p>
      }
    >
      <div aria-hidden="true" className="flex h-3">
        {props.pesos.map(({ id, percentual }, indice) => (
          <span key={id} className={CORES[indice % CORES.length]} style={{ width: `${String(percentual)}%` }} />
        ))}
      </div>
      <ul>
        {props.pesos.map((peso, indice) => (
          <li
            key={peso.id}
            className={`flex flex-wrap items-center justify-between gap-2 border-t border-border py-2 ${peso.percentual !== peso.original ? 'bg-status-warning-soft' : ''}`}
          >
            <span className="flex items-center gap-2 text-sm">
              <span aria-hidden="true" className={`size-2.5 ${CORES[indice % CORES.length] ?? ''}`} />
              {peso.rotulo}
              {peso.restricao === '' ? null : <span className="text-muted-foreground">· {peso.restricao}</span>}
            </span>
            <CelulaEditavel
              rotulo={`Peso de ${peso.rotulo} em %`}
              valor={peso.percentual}
              original={peso.original}
              casas={0}
              invalida={soma === 100 ? 'nao' : 'sim'}
              aoMudar={(valor) => {
                props.aoMudar(peso.id, valor);
              }}
            />
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        Para o consultor, a nota é recalculada sem satisfação: os outros três pesos são reescalados para somar 100
        (D-643).
      </p>
    </Cartao>
  );
}

function ListaDeHoras(props: { readonly titulo: string; readonly itens: ReadonlyArray<LinhaDeTempo> }) {
  return (
    <Cartao titulo={props.titulo}>
      <dl>
        {props.itens.map(({ rotulo, horas }) => (
          <div key={rotulo} className="flex justify-between gap-3 border-t border-border py-2 text-sm">
            <dt>{rotulo}</dt>
            <dd className="font-semibold tabular-nums">{horas}</dd>
          </div>
        ))}
      </dl>
    </Cartao>
  );
}

function Previa({ exemplo }: { readonly exemplo: SaudeDeExemplo }) {
  const { previa } = exemplo;
  return (
    <Cartao titulo="Prévia com a carteira real">
      <p className="text-[13px] text-muted-foreground">Como ficariam as notas com os pesos do rascunho</p>
      <dl className="flex flex-col gap-2 text-sm">
        <div className="flex justify-between">
          <dt>Nota média</dt>
          <dd className="font-semibold tabular-nums">
            {previa.notaAntes} → {previa.notaDepois}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt>Clientes no vermelho</dt>
          <dd className="font-semibold tabular-nums">
            {previa.vermelhoAntes} → {previa.vermelhoDepois}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt>Mudam de faixa</dt>
          <dd className="font-semibold tabular-nums">{previa.mudamDeFaixa} clientes</dd>
        </div>
      </dl>
    </Cartao>
  );
}

function Editor({ exemplo }: { readonly exemplo: SaudeDeExemplo }) {
  const [pesos, setPesos] = useState(exemplo.pesos);
  const soma = somar(pesos);
  return (
    <CorpoDoPadrao
      codigo="T-608"
      titulo="Nota de saúde e tempos padrão"
      documento={exemplo.documento}
      alteracoes={pesos.filter(({ percentual, original }) => percentual !== original).length}
      {...(soma === 100 ? {} : { motivoParaNaoPublicar: 'a soma dos pesos (precisa fechar 100%)' })}
    >
      {() => (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Pesos
            pesos={pesos}
            aoMudar={(id, percentual) => {
              setPesos((atuais) => atuais.map((p) => (p.id === id ? { ...p, percentual } : p)));
            }}
          />
          <Previa exemplo={exemplo} />
          <ListaDeHoras titulo="Tempo de escritório por entrega (D-639)" itens={exemplo.tempos} />
          <ListaDeHoras titulo="Capacidade-alvo" itens={exemplo.capacidades} />
        </div>
      )}
    </CorpoDoPadrao>
  );
}

export function TelaSaude() {
  const { exemplos } = useCasosDeUso();
  const leitura = useLeitura(exemplos.padroes.lerSaude);
  return (
    <MolduraDaPagina>
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo a nota de saúde…">
        {(exemplo) => <Editor exemplo={exemplo} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
