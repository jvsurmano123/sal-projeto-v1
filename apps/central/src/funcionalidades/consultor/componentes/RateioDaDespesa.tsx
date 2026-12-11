import { Botao } from '@central/ui';
import { Entrada, Marcador, textoEmReais } from '../../comum';
import type { ClienteDaDespesa } from '../tipos.ts';
import { somaDasPartes, type ParteDoFormulario } from './formularioDaDespesa.ts';
import type { ErrosDoFormulario } from './validacaoDaDespesa.ts';

function LinhaDaParte(props: {
  readonly parte: ParteDoFormulario;
  readonly indice: number;
  readonly mudarParte: (indice: number, parte: Partial<ParteDoFormulario>) => void;
  readonly removerParte: (indice: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-end gap-2 border-t border-border pt-2">
      <span className="grow text-sm text-foreground">{props.parte.cliente}</span>
      <div className="w-32">
        <Entrada
          rotulo="Parte (R$)"
          inputMode="decimal"
          valor={props.parte.valor}
          aoMudar={(valor) => {
            props.mudarParte(props.indice, { valor });
          }}
        />
      </div>
      <Marcador
        rotulo="Repassar"
        checked={props.parte.repassar}
        aoMudar={(repassar) => {
          props.mudarParte(props.indice, { repassar });
        }}
      />
      <Botao
        variante="texto"
        onClick={() => {
          props.removerParte(props.indice);
        }}
      >
        Remover
      </Botao>
    </div>
  );
}

export function RateioDaDespesa(props: {
  readonly partes: ReadonlyArray<ParteDoFormulario>;
  readonly clientesDoDia: ReadonlyArray<ClienteDaDespesa>;
  readonly valor: number | null;
  readonly erros: ErrosDoFormulario;
  readonly sugerir: () => void;
  readonly adicionar: () => void;
  readonly mudarParte: (indice: number, parte: Partial<ParteDoFormulario>) => void;
  readonly removerParte: (indice: number) => void;
}) {
  const poucosClientes = props.clientesDoDia.length < 2;
  return (
    <div className="flex flex-col gap-2 border border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium text-foreground">Rateio entre clientes</span>
        <Botao variante="secundario" disabled={poucosClientes || props.valor === null} onClick={props.sugerir}>
          Dividir entre os clientes do dia
        </Botao>
      </div>
      <p className="text-[13px] leading-4 text-muted-foreground">
        {poucosClientes
          ? 'O dia precisa de duas visitas a clientes diferentes para sugerir o rateio.'
          : `${String(props.clientesDoDia.length)} clientes visitados neste dia.`}
      </p>
      {props.partes.map((parte, indice) => (
        <LinhaDaParte
          key={parte.clienteId}
          parte={parte}
          indice={indice}
          mudarParte={props.mudarParte}
          removerParte={props.removerParte}
        />
      ))}
      {props.partes.length === 0 ? null : (
        <p className="text-sm text-muted-foreground">
          Soma das partes: {textoEmReais(somaDasPartes(props.partes))}
          {props.valor === null ? '' : ` · valor da despesa: ${textoEmReais(props.valor)}`}
        </p>
      )}
      {props.erros.rateio === undefined ? null : (
        <p role="alert" className="text-rotulo text-destructive">
          {props.erros.rateio}
        </p>
      )}
      {props.erros.parte === undefined ? null : (
        <p role="alert" className="text-rotulo text-destructive">
          {props.erros.parte}
        </p>
      )}
      <Botao variante="secundario" disabled={props.valor === null} onClick={props.adicionar}>
        Adicionar cliente
      </Botao>
    </div>
  );
}
