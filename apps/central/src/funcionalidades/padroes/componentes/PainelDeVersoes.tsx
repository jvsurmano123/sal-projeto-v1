import type { DocumentoDoPadraoDeManejo } from '@central/dominio';
import { formatarDia, textoDeQuantidade } from './formatos.ts';
import { mudancasDoPadrao } from './mudancasDoPadrao.ts';

function LinhaDaVersao(props: { readonly titulo: string; readonly detalhe: string; readonly selo?: string }) {
  return (
    <li className="flex flex-col gap-0.5 border-b border-border px-6 py-3.5">
      <span className="flex items-center justify-between">
        <span className="text-sm leading-5 font-semibold text-foreground tabular-nums">{props.titulo}</span>
        {props.selo === undefined ? null : (
          <span className="rounded-[3px] bg-status-ok-soft px-2 py-0.5 text-xs leading-4 font-semibold text-status-ok">
            {props.selo}
          </span>
        )}
      </span>
      <span className="text-[13px] leading-[18px] text-muted-foreground tabular-nums">{props.detalhe}</span>
    </li>
  );
}

export function textoDasMudancas(mudancas: ReadonlyArray<string>) {
  if (mudancas.length === 0) return 'sem alterações';
  return `${textoDeQuantidade(mudancas.length, 'alteração', 'alterações')} · ${mudancas.join(', ')}`;
}

export function PainelDeVersoes({ documento }: { readonly documento: DocumentoDoPadraoDeManejo }) {
  const vigente = documento.versoes.at(-1);
  const publicadas = [...documento.versoes].reverse();
  return (
    <section aria-label="Versões" className="flex grow basis-0 flex-col border border-border bg-card">
      <h2 className="border-b border-border px-6 py-4 font-body text-lg leading-[26px] font-semibold text-foreground">
        Versões
      </h2>
      <ol className="flex flex-col">
        {documento.rascunho === null ? null : (
          <LinhaDaVersao
            titulo={`v${String((vigente?.numero ?? 0) + 1)} · rascunho`}
            detalhe={
              vigente === undefined
                ? 'primeira versão'
                : textoDasMudancas(mudancasDoPadrao(vigente.conteudo, documento.rascunho.conteudo))
            }
          />
        )}
        {publicadas.map((versao) => {
          const anterior = documento.versoes.find((candidata) => candidata.numero === versao.numero - 1);
          const mudou =
            anterior === undefined
              ? 'primeira versão'
              : textoDasMudancas(mudancasDoPadrao(anterior.conteudo, versao.conteudo));
          const emUso = versao.numero === vigente?.numero;
          return (
            <LinhaDaVersao
              key={versao.numero}
              titulo={`v${String(versao.numero)}${emUso ? ' · em uso' : ''}`}
              detalhe={`${formatarDia(versao.vigenteDesde)} · ${mudou}`}
              {...(emUso ? { selo: 'Publicado' } : {})}
            />
          );
        })}
      </ol>
    </section>
  );
}
