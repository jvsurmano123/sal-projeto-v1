import type { RetiroDaTelaDeCadastro } from '@central/aplicacao';
import { Botao, cn } from '@central/ui';
import { Link } from 'react-router';

function resumo(retiro: RetiroDaTelaDeCadastro) {
  if (retiro.pastos === 0) return `${String(retiro.currais)} currais`;
  return `${String(retiro.pastos)} pastos · ${retiro.capataz === null ? 'sem capataz' : `capataz ${retiro.capataz}`}`;
}

function Detalhes(props: {
  readonly retiro: RetiroDaTelaDeCadastro;
  readonly aoEditar: () => void;
  readonly aoExcluir: () => void;
  readonly aoAbrirCurrais: () => void;
  readonly aoAbrirCochos: () => void;
  readonly aoAbrirPluviometros: () => void;
}) {
  const { retiro } = props;
  return (
    <div className="flex flex-col gap-1 pt-1 pb-2 pl-6 text-sm leading-5 text-foreground">
      <span className="font-semibold">{`Pastos (${String(retiro.pastos)})`}</span>
      <span className="flex flex-wrap items-center gap-x-2">
        <Botao variante="texto" className="h-6" onClick={props.aoAbrirCurrais}>
          {`Currais (${String(retiro.currais)})`}
        </Botao>
        <span aria-hidden="true">·</span>
        <Botao variante="texto" className="h-6" onClick={props.aoAbrirCochos}>
          {`Cochos (${String(retiro.cochos)})`}
        </Botao>
      </span>
      <Botao variante="texto" className="h-6 self-start" onClick={props.aoAbrirPluviometros}>
        {`Pluviômetros (${String(retiro.pluviometros)})`}
      </Botao>
      <span className="flex items-center gap-2">
        <Botao variante="texto" className="h-6" aria-label={`Editar ${retiro.nome}`} onClick={props.aoEditar}>
          Editar retiro
        </Botao>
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
  readonly aoEditar: () => void;
  readonly aoExcluir: () => void;
  readonly aoAbrirCurrais: () => void;
  readonly aoAbrirCochos: () => void;
  readonly aoAbrirPluviometros: () => void;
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
      {aberto ? (
        <Detalhes
          retiro={retiro}
          aoEditar={props.aoEditar}
          aoExcluir={props.aoExcluir}
          aoAbrirCurrais={props.aoAbrirCurrais}
          aoAbrirCochos={props.aoAbrirCochos}
          aoAbrirPluviometros={props.aoAbrirPluviometros}
        />
      ) : null}
    </li>
  );
}

function RodapeDaArvore(props: {
  readonly sistemasDeTerminacao: number;
  readonly racas: number;
  readonly enderecoDasRacas: string;
  readonly aoAbrirSistemas: () => void;
}) {
  return (
    <div className="flex flex-col gap-1 border-t border-border px-4 py-3 text-sm leading-5 text-muted-foreground">
      <Botao variante="texto" className="h-6 self-start" onClick={props.aoAbrirSistemas}>
        {`Sistemas de terminação (${String(props.sistemasDeTerminacao)}) →`}
      </Botao>
      <Link to={props.enderecoDasRacas} className="hover:underline">
        {`Raças da fazenda (${String(props.racas)}) → T-284`}
      </Link>
    </div>
  );
}

export function ArvoreDaFazenda(props: {
  readonly fazenda: string;
  readonly retiros: readonly RetiroDaTelaDeCadastro[];
  readonly selecionadoId: string | undefined;
  readonly sistemasDeTerminacao: number;
  readonly racas: number;
  readonly enderecoDasRacas: string;
  readonly aoNovoRetiro: () => void;
  readonly aoEscolher: (id: string) => void;
  readonly aoEditar: (retiro: RetiroDaTelaDeCadastro) => void;
  readonly aoExcluir: (retiro: RetiroDaTelaDeCadastro) => void;
  readonly aoAbrirCurrais: (retiro: RetiroDaTelaDeCadastro) => void;
  readonly aoAbrirCochos: (retiro: RetiroDaTelaDeCadastro) => void;
  readonly aoAbrirPluviometros: (retiro: RetiroDaTelaDeCadastro) => void;
  readonly aoAbrirSistemas: () => void;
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
            aoEditar={() => {
              props.aoEditar(retiro);
            }}
            aoExcluir={() => {
              props.aoExcluir(retiro);
            }}
            aoAbrirCurrais={() => {
              props.aoAbrirCurrais(retiro);
            }}
            aoAbrirCochos={() => {
              props.aoAbrirCochos(retiro);
            }}
            aoAbrirPluviometros={() => {
              props.aoAbrirPluviometros(retiro);
            }}
          />
        ))}
      </ul>
      <RodapeDaArvore
        sistemasDeTerminacao={props.sistemasDeTerminacao}
        racas={props.racas}
        enderecoDasRacas={props.enderecoDasRacas}
        aoAbrirSistemas={props.aoAbrirSistemas}
      />
    </aside>
  );
}
