import { CircleCheck, ListChecks } from 'lucide-react';
import { EstadoDoCampo } from '../../../componentes/EstadoDoCampo.tsx';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { CartaoDeAcao } from './CartaoDeAcao.tsx';

export const prancheta = 'T-580' as const;

export function TelaAcoes() {
  const { campo, perfil } = useFazendaNoCampo();
  const minhas = campo.foto.acoes.filter(({ responsavelId }) => responsavelId === perfil.usuarioId);
  const abertas = minhas
    .filter(({ situacao }) => situacao === 'aberta')
    .toSorted((a, b) => a.prazo.localeCompare(b.prazo));
  const mes = campo.hoje.slice(0, 'AAAA-MM'.length);
  const feitas = minhas.filter(({ situacao, feitaEm }) => situacao === 'feita' && (feitaEm ?? '').startsWith(mes));
  return (
    <TelaDoCampo titulo="Ações" subtitulo={`Para você · ${String(abertas.length)} abertas`}>
      {abertas.length === 0 ? (
        <EstadoDoCampo icone={ListChecks} titulo="Nenhuma ação aberta">
          Quando a consultoria ou um alerta criar uma ação para você, ela aparece aqui.
        </EstadoDoCampo>
      ) : (
        <ul aria-label="Ações abertas" className="flex flex-col gap-3">
          {abertas.map((acao) => (
            <CartaoDeAcao key={acao.id} acao={acao} />
          ))}
        </ul>
      )}
      <section aria-label="Feitas este mês" className="flex flex-col gap-2">
        <h2 className="text-base font-semibold tracking-wider uppercase">{`Feitas este mês · ${String(feitas.length)}`}</h2>
        {feitas.map(({ id, titulo }) => (
          <p
            key={id}
            className="flex items-center gap-2 border-2 border-border bg-secondary p-3 text-base line-through"
          >
            <CircleCheck aria-hidden="true" size={20} className="shrink-0 text-status-ok" />
            {titulo}
          </p>
        ))}
      </section>
    </TelaDoCampo>
  );
}
