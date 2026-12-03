import { Botao, SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, Vazio } from '../../comum';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import type { AgenteConectado } from '../tipos.ts';

export const prancheta = 'T-008' as const;

function CartaoDoAgente(props: {
  readonly agente: AgenteConectado;
  readonly situacao: 'ativo' | 'revogado';
  readonly aoRevogar: () => void;
}) {
  const { agente } = props;
  return (
    <Cartao
      titulo={agente.nome}
      acao={
        props.situacao === 'ativo' ? (
          <SeloDeStatus estado="ok" palavra="Ativo" />
        ) : (
          <SeloDeStatus estado="offline" palavra="Revogado" />
        )
      }
    >
      <p className="text-sm text-muted-foreground">
        Conectado em {agente.desde} · último uso {agente.ultimoUso}
      </p>
      <ul className="list-disc pl-5 text-sm">
        {agente.permissoes.map((permissao) => (
          <li key={permissao}>{permissao}</li>
        ))}
      </ul>
      <p className="text-[13px] text-muted-foreground">
        O que ele já lançou fica marcado "via agente" ({agente.acoes} ações).
      </p>
      {props.situacao === 'ativo' ? (
        <div>
          <Botao variante="perigo" aria-label={`Revogar ${agente.nome}`} onClick={props.aoRevogar}>
            Revogar
          </Botao>
        </div>
      ) : null}
    </Cartao>
  );
}

function CorpoDosAgentes({ agentes }: { readonly agentes: ReadonlyArray<AgenteConectado> }) {
  const [revogados, setRevogados] = useState<ReadonlyArray<string>>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  if (agentes.length === 0)
    return <Vazio titulo="Nenhum agente conectado">Só o dono ou administrador conecta agentes.</Vazio>;
  return (
    <>
      <p className="text-sm text-muted-foreground">
        Só o dono ou administrador conecta agentes (D-881). Aqui você vê a lista.
      </p>
      <AvisoDeExemplo mensagem={aviso} />
      {agentes.map((agente) => (
        <CartaoDoAgente
          key={agente.id}
          agente={agente}
          situacao={revogados.includes(agente.id) ? 'revogado' : 'ativo'}
          aoRevogar={() => {
            setRevogados((atual) => [...atual, agente.id]);
            setAviso('O acesso do agente não foi revogado de verdade.');
          }}
        />
      ))}
    </>
  );
}

export function TelaAgentes() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDeExemplo ler={exemplos.consultor.lerAgentes} sobretitulo="Conta" titulo="Agentes conectados">
      {(agentes) => <CorpoDosAgentes agentes={agentes} />}
    </TelaDeExemplo>
  );
}
