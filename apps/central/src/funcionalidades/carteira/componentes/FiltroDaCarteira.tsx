import type { ClienteDaCarteira } from '@central/aplicacao';
import { emRisco } from '../../comum/risco.ts';
import type { AreaDaSaude } from '@central/dominio';
import { AREAS, ehArea } from './colunasDaCarteira.tsx';

export type Filtro = 'todos' | 'em_risco' | 'renovacao';

const OPCOES = [
  { id: 'todos', rotulo: (total: number) => `Todos · ${String(total)}` },
  { id: 'em_risco', rotulo: (total: number) => `Em risco · ${String(total)}` },
  { id: 'renovacao', rotulo: (total: number) => `Renovação em 60 dias · ${String(total)}` },
] as const;

function contagem(clientes: ReadonlyArray<ClienteDaCarteira>) {
  return {
    todos: clientes.length,
    em_risco: clientes.filter(emRisco).length,
    renovacao: clientes.filter((cliente) => cliente.renovacaoTom !== 'neutro').length,
  };
}

export function FiltroDaCarteira({
  clientes,
  filtro,
  aoFiltrar,
  area,
  aoFiltrarArea,
}: {
  readonly clientes: ReadonlyArray<ClienteDaCarteira>;
  readonly filtro: Filtro;
  readonly aoFiltrar: (filtro: Filtro) => void;
  readonly area: AreaDaSaude | '';
  readonly aoFiltrarArea: (area: AreaDaSaude | '') => void;
}) {
  const totais = contagem(clientes);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {OPCOES.map((opcao) => (
        <button
          key={opcao.id}
          type="button"
          aria-pressed={filtro === opcao.id}
          onClick={() => {
            aoFiltrar(opcao.id);
          }}
          className={`h-9 border px-3 font-body text-sm ${
            filtro === opcao.id
              ? 'border-foreground bg-foreground text-background'
              : 'border-border bg-card text-foreground hover:bg-secondary'
          }`}
        >
          {opcao.rotulo(totais[opcao.id])}
        </button>
      ))}
      <select
        aria-label="Área"
        value={area}
        onChange={(evento) => {
          aoFiltrarArea(ehArea(evento.target.value) ? evento.target.value : '');
        }}
        className="h-9 border border-border bg-card px-2 font-body text-sm text-foreground"
      >
        <option value="">Área</option>
        {AREAS.map((opcao) => (
          <option key={opcao.id} value={opcao.id}>
            {opcao.rotulo}
          </option>
        ))}
      </select>
    </div>
  );
}

export function filtrar(
  clientes: ReadonlyArray<ClienteDaCarteira>,
  filtro: Filtro,
  area: AreaDaSaude | '',
): ReadonlyArray<ClienteDaCarteira> {
  return clientes.filter((cliente) => {
    if (filtro === 'em_risco' && !emRisco(cliente)) return false;
    if (filtro === 'renovacao' && cliente.renovacaoTom === 'neutro') return false;
    if (area !== '' && cliente.areas[area] !== 'amarelo' && cliente.areas[area] !== 'vermelho') return false;
    return true;
  });
}
