import type { PoligonoDaTelaDeCadastro } from '@central/aplicacao';
import { cn } from '@central/ui';
import { decimalPtBr } from '../../cliente/index.ts';
import { RETIRO_PADRAO, type PoligonoEmEdicao } from './useRascunhoDaImportacao.ts';

const CAMPO =
  'h-9 min-w-0 border border-input bg-card px-2 text-sm text-foreground disabled:bg-secondary disabled:opacity-55';

type Props = {
  readonly poligono: PoligonoDaTelaDeCadastro;
  readonly edicao: PoligonoEmEdicao;
  readonly retiros: readonly { readonly id: string; readonly nome: string }[];
  readonly selecionado: 'sim' | 'nao';
  readonly aoSelecionar: () => void;
  readonly aoMudar: (mudanca: Partial<PoligonoEmEdicao>) => void;
};

function CamposDeRetiroEArea(props: Props) {
  const { poligono, edicao } = props;
  const semRetiro = edicao.incluir && edicao.retiroId === RETIRO_PADRAO;
  return (
    <>
      <select
        aria-label={`Retiro de ${poligono.nome}`}
        value={edicao.retiroId}
        disabled={!edicao.incluir}
        className={cn(
          CAMPO,
          'col-start-2 sm:col-start-auto',
          semRetiro && 'border-destructive font-semibold text-destructive',
        )}
        onChange={(evento) => {
          props.aoMudar({ retiroId: evento.target.value });
        }}
      >
        <option value={RETIRO_PADRAO}>Retiro…</option>
        {props.retiros.map((retiro) => (
          <option key={retiro.id} value={retiro.id}>
            {retiro.nome}
          </option>
        ))}
      </select>
      <span className="col-start-2 text-sm text-muted-foreground tabular-nums sm:col-start-auto sm:text-right">
        {`≈ ${decimalPtBr(poligono.areaHa, 1)} ha`}
      </span>
    </>
  );
}

export function LinhaDoPoligono(props: Props) {
  const { poligono, edicao } = props;
  return (
    <li
      onFocus={props.aoSelecionar}
      onMouseEnter={props.aoSelecionar}
      className={cn(
        'grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 border-t border-border px-3 py-2 first:border-t-0',
        'sm:grid-cols-[auto_minmax(0,1fr)_140px_84px_96px]',
        props.selecionado === 'sim' && 'bg-secondary',
      )}
    >
      <input
        type="checkbox"
        aria-label={`Importar ${poligono.nome}`}
        checked={edicao.incluir}
        className="size-5 accent-primary"
        onChange={(evento) => {
          props.aoMudar({ incluir: evento.target.checked });
        }}
      />
      <input
        type="text"
        aria-label={`Nome do pasto ${poligono.nome}`}
        value={edicao.nome}
        disabled={!edicao.incluir}
        aria-invalid={edicao.incluir && edicao.nome.trim() === '' ? true : undefined}
        className={cn(CAMPO, 'font-medium', props.selecionado === 'sim' && 'font-bold')}
        onChange={(evento) => {
          props.aoMudar({ nome: evento.target.value });
        }}
      />
      <CamposDeRetiroEArea {...props} />
      <input
        type="text"
        inputMode="numeric"
        aria-label={`Capacidade (UA) de ${poligono.nome}`}
        placeholder="Cap. (UA)"
        value={edicao.capacidade}
        disabled={!edicao.incluir}
        className={cn(CAMPO, 'col-start-2 text-right tabular-nums sm:col-start-auto')}
        onChange={(evento) => {
          props.aoMudar({ capacidade: evento.target.value });
        }}
      />
    </li>
  );
}
