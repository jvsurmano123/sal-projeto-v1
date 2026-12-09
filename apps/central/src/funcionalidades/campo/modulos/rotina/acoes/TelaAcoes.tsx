import { acoesVisiveis } from '@central/dominio';
import { CircleCheck, ListChecks } from 'lucide-react';
import { useState } from 'react';
import { EstadoDoCampo } from '../../../componentes/EstadoDoCampo.tsx';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { CartaoDeAcao } from './CartaoDeAcao.tsx';

export const prancheta = 'T-580' as const;

export function TelaAcoes() {
  const { campo, perfil, fazendaId } = useFazendaNoCampo();
  const minhas = acoesVisiveis(perfil.usuario, fazendaId, campo.foto.acoes);
  const abertas = minhas
    .filter(({ situacao }) => situacao === 'aberta')
    .toSorted((a, b) => a.prazo.localeCompare(b.prazo));
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const aberta = escolhida === null ? abertas[0]?.id : abertas.find(({ id }) => id === escolhida)?.id;
  const mes = campo.hoje.slice(0, 'AAAA-MM'.length);
  const feitas = minhas.filter(({ situacao, feitaEm }) => situacao === 'feita' && (feitaEm ?? '').startsWith(mes));
  return (
    <TelaDoCampo titulo="Ações" subtitulo={`Para você · ${String(abertas.length)} abertas`}>
      {abertas.length === 0 ? (
        <EstadoDoCampo icone={ListChecks} titulo="Nenhuma ação aberta">
          Quando a consultoria ou um alerta criar uma ação para você, ela aparece aqui.
        </EstadoDoCampo>
      ) : (
        <ul aria-label="Ações abertas" className="flex flex-col gap-2.5">
          {abertas.map((acao) => (
            <CartaoDeAcao
              key={acao.id}
              acao={acao}
              aberta={acao.id === aberta}
              aoAlternar={() => {
                setEscolhida(acao.id === aberta ? '' : acao.id);
              }}
            />
          ))}
        </ul>
      )}
      <section aria-label="Feitas este mês" className="flex flex-col gap-2.5">
        <h2 className="font-body pt-2 text-base font-semibold tracking-widest uppercase">{`Feitas este mês · ${String(feitas.length)}`}</h2>
        {feitas.map(({ id, titulo }) => (
          <p key={id} className="flex min-h-13 items-center gap-2.5 bg-secondary px-3.5 py-2 text-base line-through">
            <CircleCheck aria-hidden="true" size={18} className="shrink-0 text-status-ok" />
            {titulo}
          </p>
        ))}
      </section>
    </TelaDoCampo>
  );
}
