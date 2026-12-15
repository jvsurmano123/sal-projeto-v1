import type { AlertaDaFazenda } from '@central/dominio';
import { SeloDeStatus } from '@central/ui';
import { Cartao } from '../../comum';
import { entregasAtrasadasDoDia } from '../entregasAtrasadas.ts';

const LINHAS_NO_CARTAO = 4;

export function EntregasAtrasadas(props: {
  readonly alertas: ReadonlyArray<AlertaDaFazenda>;
  readonly nomeDaFazenda: (id: string) => string;
}) {
  const atrasadas = entregasAtrasadasDoDia(props.alertas);
  return (
    <Cartao titulo="Entregas atrasadas">
      {atrasadas.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma entrega atrasada.</p> : null}
      {atrasadas.slice(0, LINHAS_NO_CARTAO).map((alerta) => (
        <div key={alerta.id} className="flex items-start justify-between gap-3 border-t border-border py-3 text-sm">
          <span className="min-w-0">
            <span className="block font-medium text-foreground">{alerta.titulo}</span>
            <span className="block text-muted-foreground">{props.nomeDaFazenda(alerta.fazendaId)}</span>
            <span className="block text-muted-foreground">{alerta.detalhe}</span>
          </span>
          <SeloDeStatus estado="warning" palavra="Atrasada" />
        </div>
      ))}
    </Cartao>
  );
}
