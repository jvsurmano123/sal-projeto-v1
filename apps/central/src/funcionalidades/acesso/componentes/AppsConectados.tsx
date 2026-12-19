import type { AppConectado } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useCallback, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, useLeitura } from '../../comum';
import { textoDaFalhaDaConexao } from '../dados/useConexaoDeAgente';

type Desligamento = { readonly appId: string; readonly situacao: 'desligando' | 'falhou' } | null;

function textoDaData(instante: string): string {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(new Date(instante));
}

function LinhaDoApp(props: {
  readonly conectado: AppConectado;
  readonly desligamento: Desligamento;
  readonly aoDesligar: (appId: string) => void;
}) {
  const { app, conectadoEm } = props.conectado;
  const desteApp = props.desligamento?.appId === app.id ? props.desligamento.situacao : null;
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-3 first:border-t-0">
      <div className="flex min-w-0 flex-col">
        <span className="text-sm font-semibold text-foreground">{app.nome}</span>
        <span className="text-xs text-muted-foreground">Conectado em {textoDaData(conectadoEm)}</span>
        {desteApp === 'falhou' ? (
          <span role="alert" className="text-xs text-destructive">
            Não deu para desligar. Confira a conexão e tente de novo.
          </span>
        ) : null}
      </div>
      <Botao
        variante="secundario"
        carregando={desteApp === 'desligando'}
        textoCarregando="Desligando…"
        aria-label={`Desligar o ${app.nome}`}
        onClick={() => {
          props.aoDesligar(app.id);
        }}
      >
        Desligar
      </Botao>
    </li>
  );
}

export function CartaoDosAppsConectados() {
  const { acesso } = useCasosDeUso();
  const listar = useCallback(() => acesso.appsConectados.listar(), [acesso]);
  const { situacao, atualizar } = useLeitura(listar);
  const [desligamento, setDesligamento] = useState<Desligamento>(null);
  const desligar = (appId: string) => {
    setDesligamento({ appId, situacao: 'desligando' });
    void acesso.appsConectados.desligar(appId).then((feito) => {
      setDesligamento(feito.ok ? null : { appId, situacao: 'falhou' });
      if (feito.ok) atualizar();
    });
  };
  return (
    <Cartao titulo="Apps de IA conectados">
      <p className="text-sm text-muted-foreground">
        Apps de IA (como Claude ou ChatGPT) que você ligou à sua conta. Eles agem em seu nome, com as suas permissões.
        Desligar corta o acesso na hora.
      </p>
      {situacao.tipo === 'carregando' ? <p className="text-sm text-muted-foreground">Lendo…</p> : null}
      {situacao.tipo === 'falhou' ? (
        <p role="alert" className="text-sm text-destructive">
          {textoDaFalhaDaConexao(
            situacao.erro.codigo === 'sem_conexao' ? { codigo: 'sem_conexao' } : { codigo: 'falha_no_servidor' },
          )}
        </p>
      ) : null}
      {situacao.tipo === 'pronta' && situacao.valor.length === 0 ? (
        <p className="text-sm text-foreground">Nenhum app de IA conectado.</p>
      ) : null}
      {situacao.tipo === 'pronta' && situacao.valor.length > 0 ? (
        <ul className="flex flex-col">
          {situacao.valor.map((conectado) => (
            <LinhaDoApp
              key={conectado.app.id}
              conectado={conectado}
              desligamento={desligamento}
              aoDesligar={desligar}
            />
          ))}
        </ul>
      ) : null}
    </Cartao>
  );
}
