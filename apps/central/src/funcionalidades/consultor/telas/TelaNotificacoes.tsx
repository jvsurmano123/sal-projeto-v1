import { Abas, Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, Marcador } from '../../comum';
import { ListaDeAvisos } from '../componentes/ListaDeAvisos.tsx';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import type { NotificacoesDoConsultor } from '../tipos.ts';

export const prancheta = 'T-112' as const;

function CanaisDeAviso(props: {
  readonly canais: NotificacoesDoConsultor['canais'];
  readonly aoSalvar: (aviso: string) => void;
}) {
  const [ligados, setLigados] = useState(() =>
    props.canais.filter((canal) => canal.ligado === 'sim').map((canal) => canal.id),
  );
  return (
    <Cartao titulo="Canais de aviso">
      {props.canais.map((canal) => (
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
            props.aoSalvar('Os canais não foram salvos.');
          }}
        >
          Salvar canais
        </Botao>
      </div>
    </Cartao>
  );
}

function CorpoDasNotificacoes({ notificacoes }: { readonly notificacoes: NotificacoesDoConsultor }) {
  const [lidas, setLidas] = useState<ReadonlyArray<string>>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [aba, setAba] = useState<'nao_lidas' | 'todas'>('nao_lidas');
  const naoLidas = notificacoes.avisos.filter(({ id }) => !lidas.includes(id));
  const marcar = (ids: ReadonlyArray<string>) => {
    setLidas((atual) => [...atual, ...ids]);
    setAviso('A marca de lida só vale nesta tela.');
  };
  return (
    <>
      <AvisoDeExemplo mensagem={aviso} />
      <Abas
        rotulo="Avisos"
        abas={[
          { id: 'nao_lidas', rotulo: `Não lidas · ${String(naoLidas.length)}` },
          { id: 'todas', rotulo: 'Todas' },
        ]}
        ativa={aba}
        aoMudar={(id) => {
          setAba(id === 'todas' ? 'todas' : 'nao_lidas');
        }}
      >
        <div className="flex flex-col items-start gap-3 pt-4">
          <Botao
            variante="texto"
            disabled={naoLidas.length === 0}
            onClick={() => {
              marcar(naoLidas.map(({ id }) => id));
            }}
          >
            Marcar todas como lidas
          </Botao>
          <div className="w-full">
            <ListaDeAvisos
              avisos={aba === 'todas' ? notificacoes.avisos : naoLidas}
              lidas={lidas}
              aoMarcar={(id) => {
                marcar([id]);
              }}
            />
          </div>
          <p className="text-sm text-muted-foreground">
            Críticos chegam na hora por push e WhatsApp; o resto vem aqui e no resumo diário por e-mail.
          </p>
        </div>
      </Abas>
      <CanaisDeAviso canais={notificacoes.canais} aoSalvar={setAviso} />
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
