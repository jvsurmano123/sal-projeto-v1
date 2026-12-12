import { Link } from 'react-router';
import { CAMINHOS_DA_MAXIMA } from '../../casca';
import { diaEHora } from '../../comum';
import type { ChamadoDoSuporte } from '../tipos.ts';
import { trecho } from './fila.ts';
import { SeloDoChamado } from './SeloDoChamado.tsx';

export function caminhoDoChamado(chamadoId: string): string {
  return `${CAMINHOS_DA_MAXIMA.suporte}/${encodeURIComponent(chamadoId)}`;
}

function LinhaDoChamado({ chamado }: { readonly chamado: ChamadoDoSuporte }) {
  return (
    <li className="border-b border-border last:border-b-0">
      <Link
        to={caminhoDoChamado(chamado.id)}
        aria-label={`Abrir o chamado de ${chamado.autorNome} em ${diaEHora(chamado.criadoEm)}`}
        className="flex min-h-11 flex-col gap-1.5 px-4 py-3 transition-colors duration-150 hover:bg-secondary md:flex-row md:items-start md:gap-4"
      >
        <span className="flex min-w-0 grow flex-col gap-1">
          <span className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <span className="text-sm font-semibold text-foreground">{chamado.autorNome}</span>
            <span className="text-xs text-muted-foreground tabular-nums">{diaEHora(chamado.criadoEm)}</span>
          </span>
          <span className="text-xs break-all text-muted-foreground">{chamado.rota}</span>
          <span className="text-sm text-foreground">{trecho(chamado.descricao)}</span>
        </span>
        <span className="shrink-0">
          <SeloDoChamado situacao={chamado.situacao} />
        </span>
      </Link>
    </li>
  );
}

export function FilaDeChamados({ chamados }: { readonly chamados: ReadonlyArray<ChamadoDoSuporte> }) {
  return (
    <ul aria-label="Fila de chamados" className="flex flex-col border border-border bg-card">
      {chamados.map((chamado) => (
        <LinhaDoChamado key={chamado.id} chamado={chamado} />
      ))}
    </ul>
  );
}
