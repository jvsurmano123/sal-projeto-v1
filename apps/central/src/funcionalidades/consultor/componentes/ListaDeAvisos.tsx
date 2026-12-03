import { Botao, SeloDeStatus } from '@central/ui';
import type { NotificacoesDoConsultor } from '../tipos.ts';

export function ListaDeAvisos(props: {
  readonly avisos: NotificacoesDoConsultor['avisos'];
  readonly lidas: ReadonlyArray<string>;
  readonly aoMarcar: (id: string) => void;
}) {
  return (
    <ul className="flex flex-col divide-y divide-border border border-border bg-card">
      {props.avisos.map((item) => (
        <li
          key={item.id}
          className={`flex flex-wrap items-center gap-3 px-4 py-3 ${props.lidas.includes(item.id) ? 'opacity-60' : ''}`}
        >
          <SeloDeStatus estado={item.gravidade} />
          <div className="flex grow flex-col text-sm">
            <span className="font-medium">{item.titulo}</span>
            <span className="text-[13px] text-muted-foreground">
              {item.texto} · {item.quando}
            </span>
          </div>
          {props.lidas.includes(item.id) ? (
            <span className="text-[13px] text-muted-foreground">Lida</span>
          ) : (
            <Botao
              variante="secundario"
              aria-label={`Marcar como lida: ${item.titulo}`}
              onClick={() => {
                props.aoMarcar(item.id);
              }}
            >
              Marcar como lida
            </Botao>
          )}
        </li>
      ))}
    </ul>
  );
}
