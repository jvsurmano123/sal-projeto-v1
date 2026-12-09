import { conferirDecisaoDaTransferencia, paraInstante, transferenciasPendentes } from '@central/dominio';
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

function SemPendencia({ voltarPara }: { readonly voltarPara: string }) {
  return (
    <TelaDoCampo titulo="Gado chegando" voltarPara={voltarPara}>
      <EstadoDoCampo icone={CircleCheck} titulo="Nenhuma transferência pendente">
        Quando outro retiro mandar gado, o pedido aparece aqui para aprovar e alocar.
      </EstadoDoCampo>
    </TelaDoCampo>
  );
}

function SemPermissao({ voltarPara }: { readonly voltarPara: string }) {
  return (
    <TelaDoCampo titulo="Gado chegando" voltarPara={voltarPara}>
      <EstadoDoCampo icone={Clock} titulo="Sem permissão">
        A transferência é recebida pelo capataz do retiro de destino. Depois de dois dias, o gerente ou o dono também
        pode receber.
      </EstadoDoCampo>
    </TelaDoCampo>
  );
}

export function TelaAprovarAlocacao() {
  const { campo, fazendaId, perfil } = useFazendaNoCampo();
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const agora = paraInstante(Date.parse(campo.foto.geradoEm));
  const todas = transferenciasPendentes(campo.foto);
  const pendentes = todas.filter(
    (pendente) =>
      conferirDecisaoDaTransferencia({
        usuario: perfil.usuario,
        fazendaId,
        pacote: campo.foto,
        pendente,
        agora,
      }).ok,
  );
  const selecionada = pendentes.find(({ eventoId }) => eventoId === escolhido);
  const voltarPara = `/campo/${fazendaId}/rebanho`;
  if (todas.length === 0) return <SemPendencia voltarPara={voltarPara} />;
  if (pendentes.length === 0) return <SemPermissao voltarPara={voltarPara} />;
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
      <ListaDePedidos pendentes={pendentes} foto={campo.foto} aoEscolher={setEscolhido} />
      <AvisoDoRebanho tom="informativo">
        O capataz do retiro de destino recebe e aloca. Depois de dois dias, o gerente ou o dono também pode receber. A
        soma das cabeças precisa fechar com o pedido; os animais só mudam de pasto depois da aprovação.
      </AvisoDoRebanho>
    </TelaDoCampo>
  );
}
