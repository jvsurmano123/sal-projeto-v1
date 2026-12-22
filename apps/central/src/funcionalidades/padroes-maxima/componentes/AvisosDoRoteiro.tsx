import { Botao } from '@central/ui';
import { Info } from 'lucide-react';
import type { ReactNode } from 'react';
import type { EdicaoDoRoteiro } from '../dados/useRoteiroEmEdicao.ts';

function Faixa({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-l-3 border-status-info bg-status-info-soft px-4 py-2 text-sm">
      <Info aria-hidden="true" className="size-4 shrink-0 text-status-info" />
      {children}
    </div>
  );
}

export function AvisosDoRoteiro({ edicao }: { readonly edicao: EdicaoDoRoteiro }) {
  const { saiu, origem } = edicao;
  return (
    <>
      {origem === 'copia' ? (
        <Faixa>
          <span role="status">Trouxemos de volta o que você não tinha salvado neste navegador.</span>
          <Botao variante="texto" className="h-11" onClick={edicao.descartarCopia}>
            Descartar
          </Botao>
        </Faixa>
      ) : null}
      {saiu === null ? null : (
        <Faixa>
          <span role="status">{saiu.texto}</span>
          <Botao
            key={saiu.texto}
            autoFocus
            variante="texto"
            className="h-11"
            onClick={() => {
              edicao.mudar(saiu.antes);
            }}
          >
            Desfazer
          </Botao>
        </Faixa>
      )}
    </>
  );
}

export function EscolhaDaCopia({ edicao }: { readonly edicao: EdicaoDoRoteiro }) {
  const { emDuvida } = edicao;
  if (emDuvida === null) return null;
  return (
    <section
      aria-label="Alterações não salvas"
      className="flex max-w-[640px] flex-col gap-3 border-l-3 border-status-warning bg-status-warning-soft p-4 text-sm"
    >
      <p className="font-semibold">O roteiro mudou depois das suas alterações</p>
      <p>
        Este navegador guarda alterações suas que não foram salvas, e o roteiro da Central mudou desde então. Se você
        usar as suas, elas entram no lugar do roteiro atual quando salvar.
      </p>
      <div className="flex flex-wrap gap-3">
        <Botao
          className="h-11"
          onClick={() => {
            edicao.usarCopia(emDuvida);
          }}
        >
          Usar as minhas alterações
        </Botao>
        <Botao variante="secundario" className="h-11" onClick={edicao.descartarCopia}>
          Ficar com o roteiro atual
        </Botao>
      </div>
    </section>
  );
}
