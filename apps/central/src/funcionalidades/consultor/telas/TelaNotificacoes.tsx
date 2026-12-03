import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, Marcador } from '../../comum';
import { ListaDeAvisos } from '../componentes/ListaDeAvisos.tsx';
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
      <ListaDeAvisos
        avisos={notificacoes.avisos}
        lidas={lidas}
        aoMarcar={(id) => {
          setLidas((atual) => [...atual, id]);
          setAviso('A marca de lida só vale nesta tela.');
        }}
      />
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
