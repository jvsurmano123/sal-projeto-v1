import type { LoteDaTelaDeRebanho } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useId, useState } from 'react';
import { Dialogo, Seletor } from '../../cliente/index.ts';
import { inteiro } from './formatar.ts';

const MOTIVOS = ['Vendido', 'Abatido', 'Juntado a outro lote', 'Outro (escrever)'] as const;

function AvisoDeZerar(props: {
  readonly cabecas: string;
  readonly zerar: 'sim' | 'nao';
  readonly aoMudar: (zerar: 'sim' | 'nao') => void;
}) {
  return (
    <div className="flex flex-col gap-2 border-l-3 border-status-warning bg-status-warning-soft p-4 text-sm leading-5 text-foreground">
      <p>
        Este lote ainda tem <strong>{props.cabecas} cabeças</strong>. Para encerrar, a quantidade vai a zero (
        {props.cabecas} → 0). O número fica guardado e volta se o lote for reaberto.
      </p>
      <label className="flex min-h-11 items-center gap-2 font-medium">
        <input
          type="checkbox"
          checked={props.zerar === 'sim'}
          onChange={(evento) => {
            props.aoMudar(evento.target.checked ? 'sim' : 'nao');
          }}
          className="size-5 accent-primary"
        />
        Zerar {props.cabecas} cabeças e encerrar
      </label>
      <p className="text-xs leading-4 text-muted-foreground">Só administrador ou capataz do retiro pode zerar.</p>
    </div>
  );
}

function Observacao() {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] leading-4 font-medium text-foreground">
        Observação (opcional)
      </label>
      <textarea
        id={id}
        rows={3}
        placeholder="Ex.: vendido para a Fazenda Primavera"
        className="border border-input bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
      />
    </div>
  );
}

export function DialogoEncerrarLote(props: {
  readonly lote: LoteDaTelaDeRebanho;
  readonly aoFechar: () => void;
  readonly aoConfirmar: () => void;
}) {
  const { lote } = props;
  const [motivo, setMotivo] = useState<string>(MOTIVOS[0]);
  const [zerar, setZerar] = useState<'sim' | 'nao'>('nao');
  const precisaZerar = lote.cabecas > 0;
  return (
    <Dialogo
      forma="modal"
      titulo={`Encerrar o lote ${lote.id}?`}
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao
            variante="perigo"
            disabled={precisaZerar && zerar === 'nao'}
            onClick={() => {
              props.aoConfirmar();
              props.aoFechar();
            }}
          >
            {precisaZerar ? 'Zerar e encerrar' : 'Encerrar lote'}
          </Botao>
        </>
      }
    >
      <p className="text-sm leading-5 text-foreground">
        {lote.nome} · {lote.pasto}. O lote sai das listas; o histórico continua nos relatórios e o administrador pode
        reabrir.
      </p>
      <Seletor
        rotulo="Motivo"
        valor={motivo}
        opcoes={MOTIVOS.map((item) => ({ valor: item, rotulo: item }))}
        aoMudar={setMotivo}
      />
      <Observacao />
      {precisaZerar ? <AvisoDeZerar cabecas={inteiro(lote.cabecas)} zerar={zerar} aoMudar={setZerar} /> : null}
    </Dialogo>
  );
}
