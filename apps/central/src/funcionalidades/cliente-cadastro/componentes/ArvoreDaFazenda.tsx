import type { RetiroDaTelaDeCadastro } from '@central/aplicacao';
import { Botao, cn } from '@central/ui';
import { Link } from 'react-router';

function resumo(retiro: RetiroDaTelaDeCadastro) {
  if (retiro.pastos === 0) return `${String(retiro.currais)} currais`;
  return `${String(retiro.pastos)} pastos · ${retiro.capataz === null ? 'sem capataz' : `capataz ${retiro.capataz}`}`;
}

function Detalhes(props: { readonly retiro: RetiroDaTelaDeCadastro; readonly aoExcluir: () => void }) {
  const { retiro } = props;
  return (
    <div className="flex flex-col gap-1 pt-1 pb-2 pl-6 text-sm leading-5 text-foreground">
      <span className="font-semibold">{`Pastos (${String(retiro.pastos)})`}</span>
      {retiro.currais + retiro.cochos > 0 ? (
        <span>{`Currais (${String(retiro.currais)}) · Cochos (${String(retiro.cochos)})`}</span>
      ) : null}
      {retiro.pluviometros > 0 ? <span>{`Pluviômetros (${String(retiro.pluviometros)})`}</span> : null}
      <span>
        <Botao
          variante="texto"
          className="h-6 text-muted-foreground"
          aria-label={`Excluir ${retiro.nome}`}
          onClick={props.aoExcluir}
        >
          Excluir retiro
        </Botao>
      </span>
    </div>
  );
}

function ItemDoRetiro(props: {
  readonly retiro: RetiroDaTelaDeCadastro;
  readonly aberto: 'sim' | 'nao';
  readonly aoEscolher: () => void;
  readonly aoExcluir: () => void;
}) {
  const { retiro } = props;
  const aberto = props.aberto === 'sim';
  return (
    <li>
      <button
        type="button"
        aria-expanded={aberto}
        onClick={props.aoEscolher}
        className={cn(
          'flex min-h-11 w-full cursor-pointer items-center gap-2 text-left text-sm leading-5 text-foreground hover:bg-secondary lg:min-h-8',
          aberto && 'bg-secondary',
        )}
      >
        <span aria-hidden="true" className="w-3 shrink-0 text-xs">
          {aberto ? '▾' : '▸'}
        </span>
        <span>
          <strong>{retiro.nome}</strong>
          {` · ${resumo(retiro)}`}
        </span>
      </button>
      {aberto ? <Detalhes retiro={retiro} aoExcluir={props.aoExcluir} /> : null}
    </li>
  );
}

export function ArvoreDaFazenda(props: {
  readonly fazenda: string;
  readonly retiros: readonly RetiroDaTelaDeCadastro[];
  readonly selecionadoId: string | undefined;
  readonly sistemasDeTerminacao: number;
  readonly racas: number;
  readonly enderecoDoPlano: string;
  readonly enderecoDasRacas: string;
  readonly aoNovoRetiro: () => void;
  readonly aoEscolher: (id: string) => void;
  readonly aoExcluir: (retiro: RetiroDaTelaDeCadastro) => void;
}) {
  return (
    <aside className="flex min-w-0 flex-col self-start border border-border bg-card">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h3 className="text-[15px] leading-5 font-semibold text-foreground">{props.fazenda}</h3>
        <Botao variante="texto" onClick={props.aoNovoRetiro}>
          + Retiro
        </Botao>
      </div>
      <ul aria-label="Retiros" className="flex flex-col px-4 py-3">
        {props.retiros.map((retiro) => (
          <ItemDoRetiro
            key={retiro.id}
            retiro={retiro}
            aberto={retiro.id === props.selecionadoId ? 'sim' : 'nao'}
            aoEscolher={() => {
              props.aoEscolher(retiro.id);
            }}
            aoExcluir={() => {
              props.aoExcluir(retiro);
            }}
          />
        ))}
      </ul>
      <div className="flex flex-col gap-1 border-t border-border px-4 py-3 text-sm leading-5 text-muted-foreground">
        <Link to={props.enderecoDoPlano} className="hover:underline">
          {`Sistemas de terminação (${String(props.sistemasDeTerminacao)}) →`}
        </Link>
        <Link to={props.enderecoDasRacas} className="hover:underline">
          {`Raças da fazenda (${String(props.racas)}) →`}
        </Link>
      </div>
    </aside>
  );
}
