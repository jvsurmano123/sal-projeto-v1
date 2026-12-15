import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { descricaoDoLancamento } from './descricaoDoLancamento.ts';
import type { FilaDeOutraPessoa } from './estadoDaFaixa.ts';
import { nomeDaPessoa, textoAguardando, textoEmRevisao } from './FaixaDeOutrasPessoas.tsx';
import { SeloDaFila } from './SeloDaFila.tsx';

function Resumo({ pessoa }: { readonly pessoa: FilaDeOutraPessoa }) {
  return (
    <>
      {pessoa.aguardando > 0 ? <p>{textoAguardando(pessoa.aguardando, pessoa.nome)}</p> : null}
      {pessoa.emRevisao > 0 ? <p>{textoEmRevisao(pessoa.emRevisao, pessoa.nome)}</p> : null}
    </>
  );
}

function DaPessoa({ pessoa }: { readonly pessoa: FilaDeOutraPessoa }) {
  const { campo } = useFazendaNoCampo();
  const nome = nomeDaPessoa(pessoa.nome);
  return (
    <section
      aria-label={`Lançamentos de ${nome}`}
      className="flex flex-col gap-3 border-l-3 border-status-warning bg-status-warning-soft p-4"
    >
      <div className="flex flex-col gap-1 text-base leading-5.5 font-semibold">
        <Resumo pessoa={pessoa} />
      </div>
      <p className="text-base leading-5.5">
        {pessoa.aguardando > 0
          ? `Só ${nome} pode corrigir ou descartar. Os que estão na fila sobem com o envio deste aparelho.`
          : `Só ${nome} pode corrigir ou descartar.`}
      </p>
      <ul className="flex flex-col gap-2">
        {pessoa.itens.map((item) => {
          const { titulo, detalhe } = descricaoDoLancamento(campo.foto, item.lancamento);
          return (
            <li
              key={item.lancamento.id}
              className="flex items-start justify-between gap-2 border border-border bg-card p-3"
            >
              <span className="flex flex-col">
                <span className="text-base leading-5.5 font-semibold">{titulo}</span>
                <span className="text-base leading-5 tabular-nums">{detalhe}</span>
              </span>
              <SeloDaFila situacao={item.situacao} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function FilaDeOutrasPessoas({ pessoas }: { readonly pessoas: ReadonlyArray<FilaDeOutraPessoa> }) {
  return pessoas.map((pessoa) => <DaPessoa key={pessoa.autorId} pessoa={pessoa} />);
}
