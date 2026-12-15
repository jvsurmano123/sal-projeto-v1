import { realizadaDoPasto, type PacoteDoCampo, type VedacaoPlanejadaDoCampo } from '@central/dominio';
import { BotaoDeCampo } from '@central/ui';
import { diaCompleto, diaEMes } from '../compartilhado/dia.ts';
import { SeloDaRotina } from '../compartilhado/SeloDaRotina.tsx';
import type { EstadoDoLancamento } from '../compartilhado/useLancar.ts';

type Props = {
  readonly pacote: PacoteDoCampo;
  readonly planejada: VedacaoPlanejadaDoCampo;
  readonly dia: string;
  readonly podeConfirmar: boolean;
  readonly estado: EstadoDoLancamento;
  readonly aoConfirmar: () => void;
};

function SeloDoRealizado({
  realizadoEm,
  inicio,
  dia,
}: {
  readonly realizadoEm: string | null;
  readonly inicio: string;
  readonly dia: string;
}) {
  if (realizadoEm !== null) return <SeloDaRotina tom="ok" palavra={`Vedado em ${diaEMes(realizadoEm)}`} />;
  if (inicio > dia) return <SeloDaRotina tom="informativo" palavra={`Começa em ${diaEMes(inicio)}`} />;
  return <SeloDaRotina tom="warning" palavra="Ainda não vedado" />;
}

function situacaoDoCartao({ pacote, planejada, dia, podeConfirmar }: Props) {
  const realizadoEm = realizadaDoPasto(pacote, planejada)?.realizadoEm ?? null;
  const cobreHoje = planejada.inicio <= dia && dia <= planejada.fim;
  return {
    nome: pacote.pastos.find(({ id }) => id === planejada.pastoId)?.nome ?? 'Pasto',
    realizadoEm,
    motivo: planejada.motivo === 'reforma' ? 'reforma' : 'vedação',
    mostraBotao: podeConfirmar && cobreHoje && realizadoEm === null,
  };
}

export function CartaoDoVedadoHoje(props: Props) {
  const { planejada, dia, estado, aoConfirmar } = props;
  const { nome, realizadoEm, motivo, mostraBotao } = situacaoDoCartao(props);
  return (
    <section aria-label={`Vedação de ${nome}`} className="flex flex-col gap-3 border-2 border-border bg-card p-4">
      <h2 className="text-lg leading-6 font-semibold">{nome}</h2>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-base leading-5 font-semibold">Planejado</span>
          <span className="text-base leading-6 tabular-nums">
            {`${diaCompleto(planejada.inicio)} a ${diaCompleto(planejada.fim)}`}
          </span>
          <span className="text-base leading-5">{motivo}</span>
        </div>
        <div className="flex min-w-0 flex-col items-start gap-1">
          <span className="text-base leading-5 font-semibold">Realizado</span>
          <SeloDoRealizado realizadoEm={realizadoEm} inicio={planejada.inicio} dia={dia} />
        </div>
      </div>
      {mostraBotao ? (
        <BotaoDeCampo
          onClick={aoConfirmar}
          className="w-full"
          {...(estado.tipo === 'salvando' ? { carregando: true } : {})}
        >
          Vedado hoje
        </BotaoDeCampo>
      ) : null}
    </section>
  );
}
