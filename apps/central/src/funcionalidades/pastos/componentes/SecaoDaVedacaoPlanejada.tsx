import type { FichaDoPasto } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';

const SITUACAO_DA_VEDACAO: Record<FichaDoPasto['comparacaoDaVedacao']['situacao'], string> = {
  sem_planejamento: 'Sem vedação planejada',
  em_aberto: 'Planejada e ainda não confirmada no campo',
  cumprida: 'Cumprida no campo',
  parcial: 'Cumprida em parte',
};

export function diaCurto(dia: string) {
  const [ano, mes, diaDoMes] = dia.split('-');
  return `${diaDoMes ?? ''}/${mes ?? ''}/${ano ?? ''}`;
}

function textoDoPlanejado(ficha: FichaDoPasto | undefined): string {
  const planejada = ficha?.vedacoesPlanejadas[0];
  return planejada === undefined ? 'sem planejamento' : `${diaCurto(planejada.inicio)} a ${diaCurto(planejada.fim)}`;
}

function textoDoRealizado(ficha: FichaDoPasto | undefined): string {
  const realizadas = ficha?.vedacoesRealizadas ?? [];
  return realizadas.length === 0
    ? 'sem registro'
    : realizadas.map((vedacao) => `${diaCurto(vedacao.inicio)} a ${diaCurto(vedacao.fim)}`).join(' · ');
}

function SituacaoDaVedacao({ ficha }: { readonly ficha: FichaDoPasto | undefined }) {
  const comparacao = ficha?.comparacaoDaVedacao;
  return (
    <>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Planejado</dt>
          <dd className="font-semibold text-foreground">{textoDoPlanejado(ficha)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Realizado no campo</dt>
          <dd className="font-semibold text-foreground">{textoDoRealizado(ficha)}</dd>
        </div>
      </dl>
      {comparacao === undefined ? null : (
        <p className="text-sm text-foreground">
          Situação: <strong>{SITUACAO_DA_VEDACAO[comparacao.situacao]}</strong>
          {comparacao.diasPlanejados === 0
            ? ''
            : ` · ${String(comparacao.diasRealizados)} de ${String(comparacao.diasPlanejados)} dias cobertos`}
        </p>
      )}
    </>
  );
}

function CamposDoPlanejado(props: {
  readonly inicio: string;
  readonly fim: string;
  readonly motivo: 'vedacao' | 'reforma';
  readonly aoMudarInicio: (valor: string) => void;
  readonly aoMudarFim: (valor: string) => void;
  readonly aoMudarMotivo: (valor: 'vedacao' | 'reforma') => void;
}) {
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-xs text-muted-foreground">Início do planejado</span>
        <input
          type="date"
          className="h-10 border border-input bg-card px-3 text-sm text-foreground"
          value={props.inicio}
          onChange={(evento) => {
            props.aoMudarInicio(evento.target.value);
          }}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-xs text-muted-foreground">Fim do planejado</span>
        <input
          type="date"
          className="h-10 border border-input bg-card px-3 text-sm text-foreground"
          value={props.fim}
          onChange={(evento) => {
            props.aoMudarFim(evento.target.value);
          }}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-xs text-muted-foreground">Motivo do planejado</span>
        <select
          className="h-10 border border-input bg-card px-3 text-sm text-foreground"
          value={props.motivo}
          onChange={(evento) => {
            props.aoMudarMotivo(evento.target.value === 'reforma' ? 'reforma' : 'vedacao');
          }}
        >
          <option value="vedacao">Vedação</option>
          <option value="reforma">Reforma</option>
        </select>
      </label>
    </div>
  );
}

function CabecalhoDaVedacao() {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="font-semibold text-foreground">Vedação planejada × realizada</h3>
      <p className="text-sm text-muted-foreground">
        O consultor planeja as datas (D-953). A fazenda confirma o dia real no campo, e os dois aparecem lado a lado.
      </p>
    </div>
  );
}

const VEDACAO_RECUSADA =
  'A vedação planejada não foi aceita. Confira as datas: o período não pode se sobrepor a outra vedação planejada deste pasto.';

export function SecaoDaVedacaoPlanejada(props: {
  readonly pastoId: string;
  readonly fazendaId: string;
  readonly ficha: FichaDoPasto | undefined;
  readonly aoMudar: () => void;
}) {
  const { paginaDoCliente } = useCasosDeUso();
  const gravador = paginaDoCliente.pastagem.gravacaoDaFichaDoPasto;
  const [inicio, setInicio] = useState('');
  const [fim, setFim] = useState('');
  const [motivo, setMotivo] = useState<'vedacao' | 'reforma'>('vedacao');
  const [aviso, setAviso] = useState<string | undefined>(undefined);
  const gravar = async () => {
    if (gravador === undefined) {
      setAviso('Sem conexão para planejar a vedação.');
      return;
    }
    const feito = await gravador.guardarVedacaoPlanejada({
      fazendaId: props.fazendaId,
      pastoId: props.pastoId,
      inicio,
      fim,
      motivo,
    });
    if (!feito.ok) {
      setAviso(VEDACAO_RECUSADA);
      return;
    }
    setAviso('Vedação planejada gravada.');
    props.aoMudar();
  };
  return (
    <section aria-label="Vedação planejada" className="flex flex-col gap-3 border border-border bg-card p-4">
      <CabecalhoDaVedacao />
      <SituacaoDaVedacao ficha={props.ficha} />
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-foreground">Planejar nova vedação</legend>
        <CamposDoPlanejado
          inicio={inicio}
          fim={fim}
          motivo={motivo}
          aoMudarInicio={setInicio}
          aoMudarFim={setFim}
          aoMudarMotivo={setMotivo}
        />
        <div>
          <Botao variante="secundario" onClick={() => void gravar()}>
            Gravar vedação planejada
          </Botao>
        </div>
      </fieldset>
      {aviso === undefined ? null : (
        <p role="status" className="text-sm leading-5 text-muted-foreground">
          {aviso}
        </p>
      )}
    </section>
  );
}
