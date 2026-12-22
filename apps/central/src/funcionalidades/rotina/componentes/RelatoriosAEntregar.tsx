import { SeloDeStatus } from '@central/ui';
import { Link } from 'react-router';
import { Cartao, ConteudoDaLeitura, textoDoDia } from '../../comum';
import type { LeituraDosRelatorios } from '../dados/useRelatoriosAEntregar.ts';
import { seloDoPrazo } from '../textos.ts';
import { caminhoDaVisita } from './LinhaDaVisita.tsx';

export function RelatoriosAEntregar(props: {
  readonly leitura: LeituraDosRelatorios;
  readonly nomeDaFazenda: (id: string) => string;
}) {
  return (
    <Cartao titulo="Relatórios a entregar">
      <ConteudoDaLeitura leitura={props.leitura} rotulo="Carregando os relatórios a entregar">
        {({ meus }) =>
          meus.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum relatório pendente.</p>
          ) : (
            <ul>
              {meus.map((relatorio) => (
                <li key={relatorio.visitaId} className="border-t border-border">
                  <Link
                    to={`${caminhoDaVisita(relatorio.visitaId)}/relatorio`}
                    className="flex min-h-11 flex-wrap items-start justify-between gap-x-3 gap-y-1 py-3 text-sm hover:bg-secondary"
                  >
                    <span className="min-w-0 grow basis-40">
                      <span className="block font-medium break-words text-foreground">
                        {props.nomeDaFazenda(relatorio.fazendaId)}
                      </span>
                      <span className="block text-muted-foreground">
                        {`Visita de ${textoDoDia(relatorio.dia).slice(0, 5)}`}
                      </span>
                    </span>
                    <SeloDeStatus {...seloDoPrazo(relatorio)} />
                  </Link>
                </li>
              ))}
            </ul>
          )
        }
      </ConteudoDaLeitura>
    </Cartao>
  );
}
