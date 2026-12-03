import { Cartao } from '../../comum';
import type { VersaoDoPadrao } from '../tipos.ts';

const SITUACAO: Record<VersaoDoPadrao['situacao'], string> = {
  rascunho: 'rascunho',
  em_uso: 'em uso',
  anterior: '',
};

export function PainelDeVersoes({ versoes }: { readonly versoes: ReadonlyArray<VersaoDoPadrao> }) {
  return (
    <Cartao titulo="Versões">
      <ul>
        {versoes.map((versao) => (
          <li key={versao.versao} className="flex flex-col gap-0.5 border-t border-border py-2 text-sm">
            <span className="flex justify-between gap-2 font-semibold">
              <span>
                v{versao.versao}
                {SITUACAO[versao.situacao] === '' ? '' : ` · ${SITUACAO[versao.situacao]}`}
              </span>
              <span className="text-xs font-normal text-muted-foreground">{versao.quando}</span>
            </span>
            <span className="text-[13px] text-muted-foreground">{versao.detalhe}</span>
          </li>
        ))}
      </ul>
    </Cartao>
  );
}
