import { Cartao } from '../../comum';
import type { VersaoDoPadrao } from '../tipos.ts';

const SITUACAO: Record<VersaoDoPadrao['situacao'], string> = {
  rascunho: 'rascunho',
  em_uso: 'em uso',
  anterior: '',
};

function DataDaVersao({ versao }: { readonly versao: VersaoDoPadrao }) {
  if (versao.situacao === 'em_uso') {
    return (
      <span className="rounded-[3px] bg-status-ok-soft px-2 py-0.5 text-xs font-medium text-status-ok">Publicado</span>
    );
  }
  return <span className="text-xs font-normal text-muted-foreground">{versao.quando}</span>;
}

function detalheDaVersao(versao: VersaoDoPadrao): string {
  return versao.situacao === 'em_uso' ? `${versao.quando} · ${versao.detalhe}` : versao.detalhe;
}

export function PainelDeVersoes({ versoes }: { readonly versoes: ReadonlyArray<VersaoDoPadrao> }) {
  return (
    <Cartao titulo="Versões">
      <ul>
        {versoes.map((versao) => (
          <li key={versao.versao} className="flex flex-col gap-0.5 border-t border-border py-2 text-sm">
            <span className="flex items-start justify-between gap-2 font-semibold">
              <span>
                v{versao.versao}
                {SITUACAO[versao.situacao] === '' ? '' : ` · ${SITUACAO[versao.situacao]}`}
              </span>
              <DataDaVersao versao={versao} />
            </span>
            <span className="text-[13px] text-muted-foreground">{detalheDaVersao(versao)}</span>
          </li>
        ))}
      </ul>
    </Cartao>
  );
}
