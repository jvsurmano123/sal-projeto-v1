import { autorizar } from '@central/dominio';
import { Info } from 'lucide-react';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { AvisoDeErro } from '../compartilhado/AvisoDeErro.tsx';
import { useLancar } from '../compartilhado/useLancar.ts';
import { CartaoDoVedadoHoje } from './CartaoDoVedadoHoje.tsx';

function motivoDoPayload(motivo: string): 'vedacao' | 'reforma' {
  return motivo === 'reforma' ? 'reforma' : 'vedacao';
}

export function TelaVedadoHoje() {
  const { campo, retiroId, fazendaId, perfil, diaDoLancamento } = useFazendaNoCampo();
  const { estado, enviar } = useLancar();
  const pacote = campo.foto;
  const podeConfirmar = autorizar(perfil.usuario, { tipo: 'confirmar_vedacao' }, { id: fazendaId }).ok;
  const doRetiro = new Set(
    pacote.pastos.filter((pasto) => retiroId === null || pasto.retiroId === retiroId).map(({ id }) => id),
  );
  const planejadas = (pacote.vedacoesPlanejadas ?? []).filter(({ pastoId }) => doRetiro.has(pastoId));
  return (
    <TelaDoCampo
      titulo="Vedação"
      subtitulo="Planejado pelo consultor e o que já foi vedado"
      voltarPara={`/campo/${fazendaId}/pasto`}
    >
      {podeConfirmar ? null : (
        <p role="status" className="flex items-start gap-2 bg-secondary p-3 text-base leading-6 text-foreground">
          <Info aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
          Só o capataz ou o gerente confirma a vedação no pasto.
        </p>
      )}
      {planejadas.length === 0 ? (
        <p className="border-2 border-dashed border-border bg-card p-4 text-base leading-6">
          Nenhuma vedação planejada pelo consultor para os pastos deste retiro.
        </p>
      ) : (
        planejadas.map((planejada) => (
          <CartaoDoVedadoHoje
            key={planejada.id}
            pacote={pacote}
            planejada={planejada}
            dia={diaDoLancamento}
            podeConfirmar={podeConfirmar}
            estado={estado}
            aoConfirmar={() => {
              void enviar({
                tipo: 'vedacao',
                payload: {
                  pastoId: planejada.pastoId,
                  inicio: diaDoLancamento,
                  fim: planejada.fim,
                  motivo: motivoDoPayload(planejada.motivo),
                  motivoOutro: null,
                  realizado: true,
                },
              });
            }}
          />
        ))
      )}
      <AvisoDeErro estado={estado} />
    </TelaDoCampo>
  );
}
