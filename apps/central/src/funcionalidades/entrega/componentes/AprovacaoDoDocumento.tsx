import type { AcaoDaAprovacao, AprovacaoNaTela, PedidoDaAprovacaoNaTela } from '../../../plataforma/supabase/nucleo/aprovacaoDoDocumento.ts';
import { Botao, SeloDeStatus } from '@central/ui';
import { useId, useState } from 'react';
import { useAprovacaoDoDocumento } from '../dados/useAprovacaoDoDocumento.ts';

const MENSAGENS: Readonly<Record<string, string>> = {
  sem_permissao: 'Seu perfil não decide esta aprovação. Peça ao gestor da carteira.',
  documento_nao_requer_aprovacao: 'Este documento não está marcado para aprovação do gestor.',
  sem_aprovacao_pendente: 'Não há aprovação pendente para esta versão.',
  documento_inexistente: 'O documento ainda não foi publicado.',
  versao_inexistente: 'A versão não existe mais. Recarregue a entrega.',
  sem_conexao: 'Sem conexão com a Central. Tente de novo quando o sinal voltar.',
  falha_no_servidor: 'A Central não respondeu. Tente de novo.',
};

function carimbo(iso: string | null): string {
  return iso === null ? '' : `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
}

function Situacao({ aprovacao }: { readonly aprovacao: AprovacaoNaTela | null }) {
  if (aprovacao === null) return <SeloDeStatus estado="info" palavra="Sem pedido de aprovação" />;
  if (aprovacao.situacao === 'pendente') {
    return <SeloDeStatus estado="warning" palavra={`Aguardando o gestor · pedido de ${aprovacao.solicitante}`} />;
  }
  if (aprovacao.situacao === 'aprovada') {
    return (
      <SeloDeStatus
        estado="ok"
        palavra={`Aprovada por ${aprovacao.decididoPor ?? 'gestor'} em ${carimbo(aprovacao.decididoEm)}`}
      />
    );
  }
  return (
    <SeloDeStatus
      estado="danger"
      palavra={`Devolvida por ${aprovacao.decididoPor ?? 'gestor'} em ${carimbo(aprovacao.decididoEm)}`}
    />
  );
}

function BotoesDaDecisao(props: {
  readonly aprovacao: AprovacaoNaTela | null;
  readonly aoDecidir: (acao: AcaoDaAprovacao) => void;
}) {
  if (props.aprovacao === null) {
    return (
      <Botao
        onClick={() => {
          props.aoDecidir('solicitar');
        }}
      >
        Enviar para aprovação
      </Botao>
    );
  }
  if (props.aprovacao.situacao !== 'pendente') return null;
  return (
    <>
      <Botao
        variante="secundario"
        onClick={() => {
          props.aoDecidir('devolver');
        }}
      >
        Devolver com comentário
      </Botao>
      <Botao
        onClick={() => {
          props.aoDecidir('aprovar');
        }}
      >
        Aprovar
      </Botao>
    </>
  );
}

function PainelDaAprovacao(props: { readonly pedido: PedidoDaAprovacaoNaTela }) {
  const [comentario, setComentario] = useState('');
  const idDoComentario = useId();
  const { estado, carregar, agir } = useAprovacaoDoDocumento(props.pedido);
  const decidir = (acao: AcaoDaAprovacao) => {
    void agir(acao, comentario.trim() === '' ? null : comentario.trim());
  };
  return (
    <div className="flex flex-col gap-3">
      {estado.tipo === 'ocioso' ? (
        <Botao
          variante="secundario"
          onClick={() => {
            void carregar();
          }}
        >
          Ver aprovação
        </Botao>
      ) : null}
      {estado.tipo === 'carregando' ? <p className="text-sm text-muted-foreground">Lendo a aprovação…</p> : null}
      {estado.tipo === 'falhou' ? (
        <p role="alert" className="text-sm leading-5 text-destructive">
          {MENSAGENS[estado.codigo] ?? 'Não foi possível ler a aprovação.'}
        </p>
      ) : null}
      {estado.tipo === 'pronto' ? (
        <>
          <Situacao aprovacao={estado.aprovacao} />
          {estado.aprovacao?.comentario === null || estado.aprovacao === null ? null : (
            <p className="text-sm leading-5 text-muted-foreground">Comentário: {estado.aprovacao.comentario}</p>
          )}
          <label htmlFor={idDoComentario} className="text-sm leading-4.5 font-medium text-foreground">
            Comentário da decisão (opcional)
          </label>
          <textarea
            id={idDoComentario}
            rows={2}
            value={comentario}
            onChange={(evento) => {
              setComentario(evento.target.value);
            }}
            className="border border-input bg-card px-3 py-2 text-sm leading-5 text-foreground focus-visible:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          />
          <div className="flex flex-wrap justify-end gap-2">
            <BotoesDaDecisao aprovacao={estado.aprovacao} aoDecidir={decidir} />
          </div>
        </>
      ) : null}
    </div>
  );
}

export function AprovacaoDoDocumento(props: { readonly pedido: PedidoDaAprovacaoNaTela }) {
  const [aberto, setAberto] = useState(false);
  return (
    <section aria-label="Aprovação do documento" className="flex flex-col gap-3 border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm leading-5 font-semibold text-foreground">Aprovação do consultor marcado (T-292)</h3>
        <Botao
          variante="secundario"
          onClick={() => {
            setAberto(!aberto);
          }}
        >
          {aberto ? 'Fechar aprovação' : 'Abrir aprovação'}
        </Botao>
      </div>
      {aberto ? <PainelDaAprovacao pedido={props.pedido} /> : null}
    </section>
  );
}
