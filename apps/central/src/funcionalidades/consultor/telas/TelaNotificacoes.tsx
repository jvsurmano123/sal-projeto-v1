import { Botao, SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, Marcador } from '../../comum';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import type { NotificacoesDoConsultor } from '../tipos.ts';

export const prancheta = 'T-112' as const;

function CorpoDasNotificacoes({ notificacoes }: { readonly notificacoes: NotificacoesDoConsultor }) {
  const [lidas, setLidas] = useState<ReadonlyArray<string>>([]);
  const [ligados, setLigados] = useState(() =>
    notificacoes.canais.filter((canal) => canal.ligado === 'sim').map((canal) => canal.id),
  );
  const [aviso, setAviso] = useState<string | null>(null);
  return (
    <>
      <AvisoDeExemplo mensagem={aviso} />
      <ul className="flex flex-col divide-y divide-border border border-border bg-card">
        {notificacoes.avisos.map((item) => (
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
            {lidas.includes(item.id) ? (
              <span className="text-[13px] text-muted-foreground">Lida</span>
            ) : (
              <Botao
                variante="secundario"
                aria-label={`Marcar como lida: ${item.titulo}`}
                onClick={() => {
                  setLidas((atual) => [...atual, item.id]);
                  setAviso('A marca de lida só vale nesta tela.');
                }}
              >
                Marcar como lida
              </Botao>
            )}
          </li>
        ))}
      </ul>
      <Cartao titulo="Canais de aviso">
        {notificacoes.canais.map((canal) => (
          <Marcador
            key={canal.id}
            rotulo={canal.rotulo}
            checked={ligados.includes(canal.id)}
            aoMudar={(marcado) => {
              setLigados((atual) => (marcado ? [...atual, canal.id] : atual.filter((id) => id !== canal.id)));
            }}
          />
        ))}
        <div>
          <Botao
            onClick={() => {
              setAviso('Os canais não foram salvos.');
            }}
          >
            Salvar canais
          </Botao>
        </div>
      </Cartao>
    </>
  );
}

export function TelaNotificacoes() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDeExemplo ler={exemplos.consultor.lerNotificacoes} sobretitulo="Central de avisos" titulo="Notificações">
      {(notificacoes) => <CorpoDasNotificacoes notificacoes={notificacoes} />}
    </TelaDeExemplo>
  );
}
