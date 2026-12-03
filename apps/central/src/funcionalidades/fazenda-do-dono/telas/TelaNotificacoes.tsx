import { Botao, SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CartaoDosCanaisDeAviso } from '../../acesso';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { TelaDaFazenda, usePermissoes } from '../componentes/TelaDaFazenda.tsx';
import type { OrigemDaLeitura } from '../portas.ts';
import type { AvisoDaFazenda } from '../tipos.ts';

export const prancheta = 'T-112' as const;

function CorpoDasNotificacoes(props: {
  readonly avisos: ReadonlyArray<AvisoDaFazenda>;
  readonly origem: OrigemDaLeitura;
}) {
  const { avisos } = props;
  const { age } = usePermissoes();
  const [lidas, setLidas] = useState<ReadonlyArray<string>>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  return (
    <>
      <AvisoDeExemplo mensagem={aviso} origem={props.origem} />
      <ul className="flex flex-col divide-y divide-border border border-border bg-card">
        {avisos.map((item) => (
          <li
            key={item.id}
            className={`flex flex-wrap items-center gap-3 px-4 py-3 ${lidas.includes(item.id) ? 'opacity-60' : ''}`}
          >
            <SeloDeStatus estado={item.gravidade} />
            <div className="flex grow flex-col text-sm">
              <span className="font-medium">{item.titulo}</span>
              <span className="text-[13px] text-muted-foreground">
                {item.texto} · {item.quando}
              </span>
            </div>
            {age && !lidas.includes(item.id) ? (
              <Botao
                variante="secundario"
                aria-label={`Marcar como lida: ${item.titulo}`}
                onClick={() => {
                  setLidas((atual) => [...atual, item.id]);
                  setAviso('A marca de lida só vale nesta tela; o aviso some quando a pendência for resolvida.');
                }}
              >
                Marcar como lida
              </Botao>
            ) : null}
          </li>
        ))}
      </ul>
      <CartaoDosCanaisDeAviso origem={props.origem === 'banco' ? 'banco' : 'exemplo'} />
    </>
  );
}

export function TelaNotificacoes() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda ler={exemplos.fazenda.lerAvisos} area="Central de avisos" titulo="Notificações">
      {(avisos, origem) => <CorpoDasNotificacoes avisos={avisos} origem={origem} />}
    </TelaDaFazenda>
  );
}
