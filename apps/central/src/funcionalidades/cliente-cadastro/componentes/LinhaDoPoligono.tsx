import type { PoligonoDaTelaDeCadastro } from '@central/aplicacao';
import { CampoDeTexto, NumeroComUnidade } from '@central/ui';
import { Seletor, decimalPtBr } from '../../cliente/index.ts';
import { RETIRO_PADRAO, type PoligonoEmEdicao } from './useRascunhoDaImportacao.ts';

export function LinhaDoPoligono(props: {
  readonly poligono: PoligonoDaTelaDeCadastro;
  readonly edicao: PoligonoEmEdicao;
  readonly retiros: readonly { readonly id: string; readonly nome: string }[];
  readonly nomeDoPadrao: string;
  readonly aoMudar: (mudanca: Partial<PoligonoEmEdicao>) => void;
}) {
  const { poligono, edicao } = props;
  return (
    <li className="flex flex-col gap-3 border-t border-border p-4 first:border-t-0">
      <label className="flex items-center gap-2 text-sm leading-5 font-medium text-foreground">
        <input
          type="checkbox"
          checked={edicao.incluir}
          className="size-5 accent-primary"
          onChange={(evento) => {
            props.aoMudar({ incluir: evento.target.checked });
          }}
        />
        Importar {poligono.nome}
        <span className="font-normal text-muted-foreground tabular-nums">· {decimalPtBr(poligono.areaHa, 1)} ha</span>
      </label>
      <div className="grid gap-3 md:grid-cols-3">
        <CampoDeTexto
          rotulo="Nome do pasto"
          value={edicao.nome}
          disabled={!edicao.incluir}
          erro={edicao.incluir && edicao.nome.trim() === '' ? 'Dê um nome ao pasto.' : undefined}
          onChange={(evento) => {
            props.aoMudar({ nome: evento.target.value });
          }}
        />
        <Seletor
          rotulo="Retiro"
          valor={edicao.retiroId}
          opcoes={[
            { valor: RETIRO_PADRAO, rotulo: `Retiro padrão (${props.nomeDoPadrao})` },
            ...props.retiros.map((retiro) => ({ valor: retiro.id, rotulo: retiro.nome })),
          ]}
          aoMudar={(retiroId) => {
            props.aoMudar({ retiroId });
          }}
        />
        <NumeroComUnidade
          rotulo="Capacidade (opcional)"
          unidade="UA"
          inputMode="numeric"
          value={edicao.capacidade}
          disabled={!edicao.incluir}
          onChange={(evento) => {
            props.aoMudar({ capacidade: evento.target.value });
          }}
        />
      </div>
    </li>
  );
}
