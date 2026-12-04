import { autorizar, transferenciasPendentes } from '@central/dominio';
import { cn } from '@central/ui';
import { CircleCheck, Clock } from 'lucide-react';
import { useState } from 'react';
import { EstadoDoCampo } from '../../../componentes/EstadoDoCampo.tsx';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { AvisoDoRebanho } from '../componentes/AvisoDoRebanho.tsx';
import { CabecalhoDaChegada, FormularioDaAlocacao } from './CamposDaAprovacao.tsx';

export const prancheta = 'T-543' as const;

const FOCO = 'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';

function ListaDePedidos({
  pendentes,
  foto,
  aoEscolher,
}: {
  readonly pendentes: ReturnType<typeof transferenciasPendentes>;
  readonly foto: ReturnType<typeof useFazendaNoCampo>['campo']['foto'];
  readonly aoEscolher: (eventoId: string) => void;
}) {
  return (
    <ul aria-label="Transferências pendentes" className="flex flex-col gap-3">
      {pendentes.map((pendente) => (
        <li key={pendente.eventoId}>
          <button
            type="button"
            onClick={() => {
              aoEscolher(pendente.eventoId);
            }}
            className={cn('flex w-full flex-col gap-1 border-2 border-foreground bg-card p-3.5 text-left', FOCO)}
          >
            <CabecalhoDaChegada pendente={pendente} foto={foto} />
            <span className="text-base leading-5 font-semibold text-primary">Aprovar e alocar</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function TelaAprovarAlocacao() {
  const { campo, fazendaId, perfil } = useFazendaNoCampo();
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const podeAprovar = autorizar(perfil.usuario, { tipo: 'aprovar' }, { id: fazendaId }).ok;
  const pendentes = transferenciasPendentes(campo.foto);
  const selecionada = pendentes.find(({ eventoId }) => eventoId === escolhido);
  const voltarPara = `/campo/${fazendaId}/rebanho`;
  if (!podeAprovar) {
    return (
      <TelaDoCampo titulo="Aprovar transferência" voltarPara={voltarPara}>
        <EstadoDoCampo icone={Clock} titulo="Sem permissão">
          A aprovação da transferência é do admin ou do gerente da fazenda.
        </EstadoDoCampo>
      </TelaDoCampo>
    );
  }
  if (selecionada !== undefined) {
    return (
      <TelaDoCampo titulo="Gado chegando" subtitulo="Aprovar e alocar" voltarPara={voltarPara}>
        <FormularioDaAlocacao
          pendente={selecionada}
          aoVoltar={() => {
            setEscolhido(null);
          }}
        />
      </TelaDoCampo>
    );
  }
  return (
    <TelaDoCampo
      titulo="Gado chegando"
      subtitulo={`${String(pendentes.length)} pedido(s) de transferência`}
      voltarPara={voltarPara}
    >
      {pendentes.length === 0 ? (
        <EstadoDoCampo icone={CircleCheck} titulo="Nenhuma transferência pendente">
          Quando outro retiro mandar gado, o pedido aparece aqui para aprovar e alocar.
        </EstadoDoCampo>
      ) : (
        <ListaDePedidos pendentes={pendentes} foto={campo.foto} aoEscolher={setEscolhido} />
      )}
      <AvisoDoRebanho tom="informativo">
        A soma das cabeças precisa fechar com o pedido. Os animais só mudam de pasto depois da aprovação.
      </AvisoDoRebanho>
    </TelaDoCampo>
  );
}
