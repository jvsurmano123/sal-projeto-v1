import type { MotivoDaVedacao, PastoDaLista } from '@central/aplicacao';
import { Info } from 'lucide-react';
import { useId, useState } from 'react';
import { dataCompleta } from './formatos.ts';

export const ID_DO_FORMULARIO_DA_VEDACAO = 'formulario-da-vedacao';

const MOTIVOS: ReadonlyArray<{ readonly id: MotivoDaVedacao; readonly rotulo: string }> = [
  { id: 'vedacao', rotulo: 'Diferimento para a seca' },
  { id: 'reforma', rotulo: 'Reforma do pasto' },
];

const DATA_COMPLETA = /^\d{4}-\d{2}-\d{2}$/;

type ErrosDaVedacao = Partial<Record<'inicio' | 'fim' | 'geral', string>>;

export type PedidoDaVedacao = { readonly inicio: string; readonly fim: string; readonly motivo: MotivoDaVedacao };

export function errosDaVedacao(erro: { readonly codigo: string }, pedido: PedidoDaVedacao): ErrosDaVedacao {
  if (erro.codigo === 'dia_da_fazenda_invalido' || erro.codigo === 'campo_invalido') {
    return !DATA_COMPLETA.test(pedido.inicio)
      ? { inicio: 'Informe a data de início.' }
      : { fim: 'Informe o fim previsto.' };
  }
  if (erro.codigo === 'vedacao_com_fim_antes_do_inicio') {
    return { fim: 'O fim previsto precisa ser no dia do início ou depois.' };
  }
  if (erro.codigo === 'sem_conexao') return { geral: 'Sem sinal: a vedação precisa de internet para ser registrada.' };
  if (erro.codigo === 'vedacao_sobreposta') {
    return { geral: 'Este pasto já tem uma vedação nesse período.' };
  }
  return { geral: 'Não foi possível registrar a vedação agora. Tente de novo.' };
}

function CampoDeData(props: {
  readonly rotulo: string;
  readonly valor: string;
  readonly erro: string | undefined;
  readonly aoMudar: (valor: string) => void;
}) {
  const id = useId();
  return (
    <div className="flex w-[200px] shrink-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-rotulo font-medium text-foreground">
        {props.rotulo}
      </label>
      <input
        id={id}
        type="date"
        value={props.valor}
        aria-invalid={props.erro === undefined ? undefined : true}
        aria-describedby={props.erro === undefined ? undefined : `${id}-erro`}
        onChange={(evento) => {
          props.aoMudar(evento.target.value);
        }}
        className={`h-10 bg-card px-3 text-sm leading-[18px] text-foreground tabular-nums ${props.erro === undefined ? 'border border-input' : 'border-2 border-destructive'}`}
      />
      {props.erro === undefined ? null : (
        <p id={`${id}-erro`} className="text-rotulo text-destructive">
          {props.erro}
        </p>
      )}
    </div>
  );
}

function AvisoDaVedacao({ vedadoAte }: { readonly vedadoAte: string | undefined }) {
  return (
    <p className="flex items-center gap-2 border-l-3 border-status-info bg-status-info-soft px-3 py-2.5 text-[13px] leading-[18px] text-foreground">
      <Info aria-hidden="true" className="size-4 shrink-0 text-status-info" />
      {vedadoAte === undefined ? (
        'Do início até a data de fim, o pasto fica fora da conta de suporte e da lotação.'
      ) : (
        <span>
          Este pasto está <span className="font-semibold">vedado até {dataCompleta(vedadoAte)}</span>: fica fora da
          conta de suporte até lá.
        </span>
      )}
    </p>
  );
}

function VedacoesAnteriores({ pasto }: { readonly pasto: PastoDaLista }) {
  if (pasto.vedacoes.length === 0) return null;
  return (
    <div className="flex flex-col">
      <h4 className="pb-1.5 text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        Vedações registradas
      </h4>
      <ul>
        {pasto.vedacoes.map((vedacao) => (
          <li
            key={`${vedacao.inicio}-${vedacao.fim}`}
            className="flex gap-4 border-t border-border py-2 text-sm leading-[18px] tabular-nums text-foreground"
          >
            {dataCompleta(vedacao.inicio)} a {dataCompleta(vedacao.fim)}
          </li>
        ))}
      </ul>
    </div>
  );
}

function CampoDoMotivo(props: {
  readonly motivo: MotivoDaVedacao;
  readonly aoMudar: (motivo: MotivoDaVedacao) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <label htmlFor={id} className="text-rotulo font-medium text-foreground">
        Motivo
      </label>
      <select
        id={id}
        value={props.motivo}
        onChange={(evento) => {
          props.aoMudar(MOTIVOS.find((candidato) => candidato.id === evento.target.value)?.id ?? 'vedacao');
        }}
        className="h-10 border border-input bg-card px-3 text-sm leading-[18px] text-foreground"
      >
        {MOTIVOS.map((motivo) => (
          <option key={motivo.id} value={motivo.id}>
            {motivo.rotulo}
          </option>
        ))}
      </select>
    </div>
  );
}

function FormularioDaVedacao(props: {
  readonly aoVedar: (pedido: PedidoDaVedacao) => Promise<ErrosDaVedacao | undefined>;
}) {
  const [pedido, setPedido] = useState<PedidoDaVedacao>({ inicio: '', fim: '', motivo: 'vedacao' });
  const [erros, setErros] = useState<ErrosDaVedacao>({});
  const enviar = async () => {
    setErros((await props.aoVedar(pedido)) ?? {});
  };
  return (
    <>
      <form
        id={ID_DO_FORMULARIO_DA_VEDACAO}
        noValidate
        onSubmit={(evento) => {
          evento.preventDefault();
          void enviar();
        }}
        className="flex items-start gap-3"
      >
        <CampoDeData
          rotulo="Início"
          valor={pedido.inicio}
          erro={erros.inicio}
          aoMudar={(inicio) => {
            setPedido({ ...pedido, inicio });
          }}
        />
        <CampoDeData
          rotulo="Fim previsto"
          valor={pedido.fim}
          erro={erros.fim}
          aoMudar={(fim) => {
            setPedido({ ...pedido, fim });
          }}
        />
        <CampoDoMotivo
          motivo={pedido.motivo}
          aoMudar={(motivo) => {
            setPedido({ ...pedido, motivo });
          }}
        />
      </form>
      {erros.geral === undefined ? null : (
        <p role="alert" className="text-rotulo text-destructive">
          {erros.geral}
        </p>
      )}
    </>
  );
}

export function SecaoDaVedacao(props: {
  readonly pasto: PastoDaLista;
  readonly aoVedar: (pedido: PedidoDaVedacao) => Promise<ErrosDaVedacao | undefined>;
}) {
  return (
    <section
      aria-labelledby="titulo-da-vedacao"
      className="flex flex-col gap-3.5 border border-border bg-card px-6 py-5"
    >
      <div className="flex flex-col gap-0.5">
        <h3 id="titulo-da-vedacao" className="text-titulo-3 font-semibold text-foreground">
          Vedação
        </h3>
        <p className="text-[13px] leading-4 text-muted-foreground">
          Pasto vedado sai da conta de suporte até a data de fim.
        </p>
      </div>
      <FormularioDaVedacao aoVedar={props.aoVedar} />
      <AvisoDaVedacao vedadoAte={props.pasto.vedadoAte} />
      <VedacoesAnteriores pasto={props.pasto} />
    </section>
  );
}
