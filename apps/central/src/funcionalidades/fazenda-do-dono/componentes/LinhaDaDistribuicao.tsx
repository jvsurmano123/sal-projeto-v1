import { Botao, SeloDeStatus } from '@central/ui';
import { textoDoNumero } from '../../comum';
import type { DistribuicaoLancada } from '../tipos.ts';

function SeloDoCocho({ cocho }: { readonly cocho: DistribuicaoLancada['cocho'] }) {
  if (cocho === 'boa') return <SeloDeStatus estado="ok" palavra="Boa" />;
  if (cocho === 'ruim') return <SeloDeStatus estado="danger" palavra="Ruim" />;
  return <span className="text-muted-foreground">sem dado</span>;
}

function SeloDoEnvio({ envio }: { readonly envio: DistribuicaoLancada['envio'] }) {
  if (envio === 'enviado') return <SeloDeStatus estado="ok" palavra="Enviado" />;
  if (envio === 'aguardando') return <SeloDeStatus estado="offline" palavra="Aguardando envio" />;
  return <SeloDeStatus estado="danger" palavra="Com problema" />;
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
  return (
    <tr className="border-t border-border hover:bg-secondary">
      {props.podeExcluir === 'sim' ? (
        <td className="px-3 py-2">
          <input
            type="checkbox"
            aria-label={`Selecionar ${lancamento.pasto} de ${lancamento.dia}`}
            checked={props.marcado === 'sim'}
            onChange={() => {
              props.aoMarcar(lancamento.id);
            }}
            className="size-5 accent-primary"
          />
        </td>
      ) : null}
      <th scope="row" className="px-3 py-2 text-left font-medium whitespace-nowrap">
        {lancamento.dia}
      </th>
      <td className="px-3 py-2">{lancamento.pasto}</td>
      <td className="px-3 py-2">{lancamento.retiro}</td>
      <td className="px-3 py-2 text-right tabular-nums">{textoDoNumero(lancamento.sacos)}</td>
      <td className="px-3 py-2">
        <SeloDoCocho cocho={lancamento.cocho} />
      </td>
      <td className="px-3 py-2">{SOBRA[lancamento.sobraAntes]}</td>
      <td className="px-3 py-2">{lancamento.local}</td>
      <td className="px-3 py-2">{lancamento.lancadoPor}</td>
      <td className="px-3 py-2">
        <SeloDoEnvio envio={lancamento.envio} />
      </td>
      {props.podeExcluir === 'sim' ? (
        <td className="px-3 py-2">
          <Botao
            variante="texto"
            aria-label={`Excluir ${lancamento.pasto} de ${lancamento.dia}`}
            onClick={() => {
              props.aoExcluir(lancamento.id);
            }}
          >
            Excluir
          </Botao>
        </td>
      ) : null}
    </tr>
  );
}
