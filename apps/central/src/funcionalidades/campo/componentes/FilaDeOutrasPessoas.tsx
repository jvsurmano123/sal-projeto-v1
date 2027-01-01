import type { ItemDaFila } from '@central/aplicacao';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { descricaoDoLancamento } from './descricaoDoLancamento.ts';
import { esperaOutraConta, type FilaDeOutraPessoa } from './estadoDaFaixa.ts';
import { nomeDaPessoa, quemLancou, textoAguardando, textoEmRevisao, textoTravados } from './FaixaDeOutrasPessoas.tsx';
import { SeloDaFila } from './SeloDaFila.tsx';

function fraseDoEnvio({ travados, aguardando }: FilaDeOutraPessoa): string | null {
  if (aguardando === 0) return null;
  if (travados === 0) return 'Com sinal, este aparelho tenta enviar o que está na fila.';
  return `Com sinal, este aparelho tenta enviar ${aguardando === 1 ? 'o outro' : 'os outros'}.`;
}

function Contagem({ pessoa }: { readonly pessoa: FilaDeOutraPessoa }) {
  return (
    <div className="flex flex-col gap-1 text-base leading-5.5 font-semibold">
      {pessoa.travados > 0 ? <p>{textoTravados(pessoa.travados, pessoa.nome)}</p> : null}
      {pessoa.aguardando > 0 ? <p>{textoAguardando(pessoa.aguardando, pessoa.nome)}</p> : null}
      {pessoa.emRevisao > 0 ? <p>{textoEmRevisao(pessoa.emRevisao, pessoa.nome)}</p> : null}
    </div>
  );
}

function OQueFazer({ pessoa }: { readonly pessoa: FilaDeOutraPessoa }) {
  const frase = fraseDoEnvio(pessoa);
  return (
    <div className="flex flex-col gap-2 text-base leading-5.5">
      {pessoa.travados > 0 ? (
        <p>
          {`${pessoa.travados === 1 ? 'Continua guardado' : 'Continuam guardados'} aqui. Para enviar: com internet, abra o Menu do campo, toque em Sair e peça para ${quemLancou(pessoa.nome)} entrar com a própria conta.`}
        </p>
      ) : null}
      {frase === null ? null : <p>{frase}</p>}
      <p>{`Só ${quemLancou(pessoa.nome)} pode corrigir ou descartar.`}</p>
    </div>
  );
}

function ItemDaPessoa({ item, nome }: { readonly item: ItemDaFila; readonly nome: string | null }) {
  const { campo } = useFazendaNoCampo();
  const { titulo, detalhe } = descricaoDoLancamento(campo.foto, item.lancamento);
  return (
    <li className="flex items-start justify-between gap-2 border border-border bg-card p-3">
      <span className="flex min-w-0 flex-col wrap-anywhere">
        <span className="text-base leading-5.5 font-semibold">{titulo}</span>
        <span className="text-base leading-5 tabular-nums">{detalhe}</span>
        {esperaOutraConta(item) ? (
          <span className="text-base leading-5.5">{`Espera ${quemLancou(nome)} entrar`}</span>
        ) : null}
      </span>
      <SeloDaFila situacao={item.situacao} />
    </li>
  );
}

function DaPessoa({ pessoa }: { readonly pessoa: FilaDeOutraPessoa }) {
  return (
    <section
      aria-label={`Lançamentos de ${nomeDaPessoa(pessoa.nome)}`}
      className="flex flex-col gap-3 border-l-3 border-status-warning bg-status-warning-soft p-4 wrap-anywhere"
    >
      <Contagem pessoa={pessoa} />
      <OQueFazer pessoa={pessoa} />
      <ul className="flex flex-col gap-2">
        {pessoa.itens.map((item) => (
          <ItemDaPessoa key={item.lancamento.id} item={item} nome={pessoa.nome} />
        ))}
      </ul>
    </section>
  );
}

export function FilaDeOutrasPessoas({ pessoas }: { readonly pessoas: ReadonlyArray<FilaDeOutraPessoa> }) {
  return pessoas.map((pessoa) => <DaPessoa key={pessoa.autorId} pessoa={pessoa} />);
}
