import { SeloDeStatus } from '@central/ui';
import { CircleCheck, CircleX, TriangleAlert, X } from 'lucide-react';
import { textoDoNumero } from '../../comum';
import type { DistribuicaoLancada } from '../tipos.ts';

function Cocho({ cocho }: { readonly cocho: DistribuicaoLancada['cocho'] }) {
  if (cocho === 'sem_dado') return <span className="text-muted-foreground">sem dado</span>;
  const Icone = cocho === 'boa' ? CircleCheck : CircleX;
  const cor = cocho === 'boa' ? 'text-status-ok' : 'text-status-danger';
  return (
    <span className={`inline-flex items-center gap-1 font-medium ${cor}`}>
      <Icone aria-hidden="true" className="size-4 shrink-0" />
      {cocho === 'boa' ? 'Boa' : 'Ruim'}
    </span>
  );
}

function Situacao({ envio }: { readonly envio: DistribuicaoLancada['envio'] }) {
  if (envio === 'enviado') return <SeloDeStatus estado="ok" palavra="Enviado" />;
  if (envio === 'aguardando') return <SeloDeStatus estado="offline" palavra="Aguardando envio" />;
  return <SeloDeStatus estado="danger" palavra="Com problema" />;
}

function Local({ lancamento }: { readonly lancamento: DistribuicaoLancada }) {
  if (lancamento.localAlerta === 'nao') return <span className="text-muted-foreground">{lancamento.local}</span>;
  return (
    <span className="inline-flex items-center gap-1 font-medium text-status-warning">
      <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
      {lancamento.local}
    </span>
  );
}

const SOBRA: Readonly<Record<DistribuicaoLancada['sobraAntes'], string>> = { sim: 'Sim', nao: 'Não', sem_dado: '—' };

export function LinhaDaDistribuicao(props: {
  readonly lancamento: DistribuicaoLancada;
  readonly marcado: 'sim' | 'nao';
  readonly podeExcluir: 'sim' | 'nao';
  readonly aoMarcar: (id: string) => void;
  readonly aoExcluir: (id: string) => void;
}) {
  const { lancamento } = props;
  const nome = `${lancamento.pasto} de ${lancamento.dia}`;
  return (
    <tr className={`h-10 border-t border-border text-sm ${props.marcado === 'sim' ? 'bg-secondary' : ''}`}>
      {props.podeExcluir === 'sim' ? (
        <td className="px-3">
          <input
            type="checkbox"
            aria-label={`Selecionar ${nome}`}
            checked={props.marcado === 'sim'}
            onChange={() => {
              props.aoMarcar(lancamento.id);
            }}
            className="size-5 accent-primary"
          />
        </td>
      ) : null}
      <th scope="row" className="px-3 text-left font-normal whitespace-nowrap tabular-nums">
        {lancamento.dia}
      </th>
      <td className="px-3 font-medium">{lancamento.pasto}</td>
      <td className="px-3">{lancamento.retiro}</td>
      <td className="px-3 text-right tabular-nums">{textoDoNumero(lancamento.sacos)}</td>
      <td className="px-3">
        <Cocho cocho={lancamento.cocho} />
      </td>
      <td className={`px-3 ${lancamento.sobraAntes === 'nao' ? 'text-muted-foreground' : ''}`}>
        {SOBRA[lancamento.sobraAntes]}
      </td>
      <td className="px-3">
        <Local lancamento={lancamento} />
      </td>
      <td className="px-3">{lancamento.lancadoPor}</td>
      <td className="px-3 whitespace-nowrap">
        <Situacao envio={lancamento.envio} />
      </td>
      {props.podeExcluir === 'sim' ? (
        <td className="px-1">
          <button
            type="button"
            aria-label={`Excluir ${nome}`}
            onClick={() => {
              props.aoExcluir(lancamento.id);
            }}
            className="inline-flex size-11 items-center justify-center text-destructive hover:bg-secondary md:size-8"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </td>
      ) : null}
    </tr>
  );
}
