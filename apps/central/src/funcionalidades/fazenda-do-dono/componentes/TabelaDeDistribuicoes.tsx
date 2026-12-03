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

export function TabelaDeDistribuicoes(props: {
  readonly lancamentos: ReadonlyArray<DistribuicaoLancada>;
  readonly selecionados: ReadonlyArray<string>;
  readonly podeExcluir: 'sim' | 'nao';
  readonly aoMarcar: (id: string) => void;
  readonly aoExcluir: (id: string) => void;
}) {
  const total = props.lancamentos.reduce((soma, lancamento) => soma + lancamento.sacos, 0);
  const cabecalhos = ['Data', 'Pasto', 'Retiro', 'Sacos', 'Cocho', 'Sobra antes', 'Local', 'Lançado por', 'Situação'];
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table aria-label="Distribuições lançadas" className="w-full border-collapse text-sm">
        <thead className="bg-secondary text-left text-xs font-semibold text-muted-foreground">
          <tr>
            {props.podeExcluir === 'sim' ? (
              <th scope="col" className="w-10 px-3 py-2">
                <span className="sr-only">Selecionar</span>
              </th>
            ) : null}
            {cabecalhos.map((nome) => (
              <th key={nome} scope="col" className={`px-3 py-2 ${nome === 'Sacos' ? 'text-right' : ''}`}>
                {nome}
              </th>
            ))}
            {props.podeExcluir === 'sim' ? (
              <th scope="col" className="w-10 px-3 py-2">
                <span className="sr-only">Excluir</span>
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {props.lancamentos.map((lancamento) => (
            <tr key={lancamento.id} className="border-t border-border hover:bg-secondary">
              {props.podeExcluir === 'sim' ? (
                <td className="px-3 py-2">
                  <input
                    type="checkbox"
                    aria-label={`Selecionar ${lancamento.pasto} de ${lancamento.dia}`}
                    checked={props.selecionados.includes(lancamento.id)}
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
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-foreground font-semibold">
            <th scope="row" className="px-3 py-2 text-left">
              Total
            </th>
            <td colSpan={2} className="px-3 py-2 text-muted-foreground">
              {props.lancamentos.length} lançamentos
            </td>
            <td className="px-3 py-2 text-right tabular-nums">{textoDoNumero(total)}</td>
            <td colSpan={5} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
