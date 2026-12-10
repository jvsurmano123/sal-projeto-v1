import type { ReactNode } from 'react';
import { Link } from 'react-router';

export type LinhaDoPadrao = {
  readonly codigo: string;
  readonly nome: string;
  readonly endereco: string;
  readonly versaoEmUso: string;
  readonly publicada: string;
  readonly rascunho: string | undefined;
};

const TITULO = 'h-9 px-4 text-left text-xs leading-4 font-semibold text-muted-foreground';

const CELULA = 'h-11 px-4 text-sm leading-5 text-foreground tabular-nums';

function SeloDoRascunho({ children }: { readonly children: ReactNode }) {
  return (
    <span className="rounded-[3px] bg-status-warning-soft px-2 py-0.5 text-xs leading-4 font-semibold text-status-warning">
      • {children}
    </span>
  );
}

export function TabelaDosPadroes({ linhas }: { readonly linhas: ReadonlyArray<LinhaDoPadrao> }) {
  return (
    <table className="w-full border border-border bg-card">
      <caption className="sr-only">Padrões Máxima do Núcleo e as versões em uso</caption>
      <thead className="bg-secondary">
        <tr>
          <th scope="col" className={TITULO}>
            Código
          </th>
          <th scope="col" className={TITULO}>
            Padrão
          </th>
          <th scope="col" className={TITULO}>
            Versão em uso
          </th>
          <th scope="col" className={TITULO}>
            Publicada
          </th>
          <th scope="col" className={TITULO}>
            Rascunho
          </th>
        </tr>
      </thead>
      <tbody>
        {linhas.map((linha) => (
          <tr key={`${linha.codigo}-${linha.nome}`} className="border-t border-border hover:bg-secondary">
            <td className={`${CELULA} text-[13px] text-muted-foreground`}>{linha.codigo}</td>
            <th scope="row" className={`${CELULA} text-left font-semibold`}>
              <Link to={linha.endereco} className="hover:underline">
                {linha.nome}
              </Link>
            </th>
            <td className={CELULA}>{linha.versaoEmUso}</td>
            <td className={CELULA}>{linha.publicada}</td>
            <td className={CELULA}>
              {linha.rascunho === undefined ? '—' : <SeloDoRascunho>{linha.rascunho}</SeloDoRascunho>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
