import type { DadosDoPbcDaTelaDeVisao, NotaDoIndicadorDaTelaDeVisao } from '@central/aplicacao';
import { Botao, cn } from '@central/ui';
import { Link } from 'react-router';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { Cartao } from '../../cliente/index.ts';
import { TEXTO_DO_TOM } from './NumeroDoPbc.tsx';

function Nota({ nota }: { readonly nota: NotaDoIndicadorDaTelaDeVisao }) {
  const publica = nota.visibilidade === 'publica';
  return (
    <li className="flex gap-4 border-t border-border pt-3 first:border-t-0 first:pt-0">
      <span
        className={cn(
          'h-5 w-16 shrink-0 rounded-[3px] text-center text-xs leading-5 font-semibold',
          publica ? 'bg-status-info-soft text-status-info' : 'bg-status-conflict-soft text-status-conflict',
        )}
      >
        {publica ? 'Pública' : 'Privada'}
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-sm leading-5 text-foreground">{nota.texto}</p>
        <p className="text-xs leading-4 text-muted-foreground">
          {nota.autor} · {nota.data} · {publica ? 'o cliente vê' : 'só equipe Máxima'}
        </p>
      </div>
    </li>
  );
}

export function NotasNosIndicadores(props: {
  readonly notas: readonly NotaDoIndicadorDaTelaDeVisao[];
  readonly aoCriar?: () => void;
}) {
  return (
    <Cartao
      titulo={`Notas nos indicadores · ${String(props.notas.length)}`}
      acao={
        props.aoCriar === undefined ? undefined : (
          <Botao variante="texto" onClick={props.aoCriar}>
            + Nova nota
          </Botao>
        )
      }
    >
      {props.notas.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma nota ainda.</p> : null}
      <ul className="flex flex-col gap-3">
        {props.notas.map((nota) => (
          <Nota key={nota.id} nota={nota} />
        ))}
      </ul>
    </Cartao>
  );
}

export function VisoesInternas({ linhas }: { readonly linhas: DadosDoPbcDaTelaDeVisao['visoesInternas'] }) {
  return (
    <Cartao
      titulo="Visões internas"
      acao={<span className="text-xs text-muted-foreground">o cliente não vê</span>}
      tom="estimado"
    >
      <ul className="flex flex-col">
        {linhas.map((linha) => (
          <li
            key={linha.rotulo}
            className="flex flex-wrap justify-between gap-x-4 border-t border-border py-2 text-sm first:border-t-0"
          >
            <span className="text-foreground">{linha.rotulo}</span>
            <span
              className={cn(
                'font-medium',
                TEXTO_DO_TOM[linha.tom] === 'text-muted-foreground' ? 'text-foreground' : TEXTO_DO_TOM[linha.tom],
              )}
            >
              {linha.valor}
            </span>
          </li>
        ))}
      </ul>
    </Cartao>
  );
}

export function ComentariosDaConsultora(props: { readonly notas: readonly NotaDoIndicadorDaTelaDeVisao[] }) {
  return (
    <Cartao titulo="Comentários da consultora">
      {props.notas.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum comentário ainda.</p> : null}
      <ul className="flex flex-col gap-3">
        {props.notas
          .filter((nota) => nota.visibilidade === 'publica')
          .map((nota) => (
            <li key={nota.id} className="flex flex-col gap-1">
              <p className="text-sm leading-5 text-foreground">{nota.texto}</p>
              <p className="text-xs text-muted-foreground">
                {nota.autor} · {nota.data}
              </p>
            </li>
          ))}
      </ul>
    </Cartao>
  );
}

export function EntregasRecebidas(props: {
  readonly entregas: DadosDoPbcDaTelaDeVisao['entregasRecebidas'];
  readonly fazendaId: string;
}) {
  return (
    <Cartao
      titulo="Entregas recebidas"
      acao={
        <Link
          to={enderecoDaFazenda(props.fazendaId, 'entregas')}
          className="inline-flex min-h-11 items-center text-[13px] font-medium text-primary lg:min-h-0"
        >
          Ver todas →
        </Link>
      }
    >
      <ul className="flex flex-col">
        {props.entregas.map((entrega) => (
          <li
            key={entrega.titulo}
            className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-2 text-sm first:border-t-0"
          >
            <span className="text-foreground">{entrega.titulo}</span>
            <span
              className={cn(
                'rounded-[3px] px-2 py-0.5 text-xs font-medium',
                entrega.tom === 'info' ? 'bg-status-info-soft text-status-info' : 'bg-status-ok-soft text-status-ok',
              )}
            >
              {entrega.marca}
            </span>
          </li>
        ))}
      </ul>
    </Cartao>
  );
}
