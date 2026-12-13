import { SeloDeStatus } from '@central/ui';
import { AvisoDeFalha, type SituacaoDaLeitura } from '../../comum';
import type { ChamadoDoUsuario } from '../portas.ts';

function SeloDoChamado({ situacao }: { readonly situacao: ChamadoDoUsuario['situacao'] }) {
  return situacao === 'respondido' ? (
    <SeloDeStatus estado="ok" palavra="Respondido" />
  ) : (
    <SeloDeStatus estado="warning" palavra="Aberto" />
  );
}

function RespostaDoSuporte({ chamado }: { readonly chamado: ChamadoDoUsuario }) {
  if (chamado.resposta === null) {
    return <p className="text-sm text-muted-foreground">Aguardando a resposta do suporte.</p>;
  }
  return (
    <div className="flex flex-col gap-1 border-l-3 border-status-info bg-status-info-soft p-3">
      <p className="text-xs font-semibold tracking-[0.1em] text-foreground uppercase">
        Resposta do suporte{chamado.respondidoEm === null ? '' : ` · ${chamado.respondidoEm}`}
      </p>
      <p className="text-sm whitespace-pre-line text-foreground">{chamado.resposta}</p>
    </div>
  );
}

function Chamado({ chamado, destaque }: { readonly chamado: ChamadoDoUsuario; readonly destaque: 'sim' | 'nao' }) {
  return (
    <li
      aria-current={destaque === 'sim' ? 'true' : undefined}
      className={`flex flex-col gap-2 p-3 ${destaque === 'sim' ? 'border-2 border-primary' : ''}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SeloDoChamado situacao={chamado.situacao} />
        <span className="text-xs text-muted-foreground tabular-nums">{chamado.abertoEm}</span>
      </div>
      <p className="text-sm whitespace-pre-line text-foreground">{chamado.descricao}</p>
      <p className="text-xs break-all text-muted-foreground">Tela: {chamado.rota}</p>
      <RespostaDoSuporte chamado={chamado} />
    </li>
  );
}

function ordenados(chamados: ReadonlyArray<ChamadoDoUsuario>, emFoco: string | null) {
  const foco = chamados.filter(({ id }) => id === emFoco);
  return [...foco, ...chamados.filter(({ id }) => id !== emFoco)];
}

function ListaDosChamados(props: {
  readonly chamados: ReadonlyArray<ChamadoDoUsuario>;
  readonly emFoco: string | null;
}) {
  if (props.chamados.length === 0) {
    return <p className="text-sm text-muted-foreground">Você ainda não abriu nenhum chamado.</p>;
  }
  const achado = props.emFoco === null || props.chamados.some(({ id }) => id === props.emFoco);
  return (
    <>
      {achado ? null : (
        <p className="text-sm text-muted-foreground">Este chamado não está entre os seus 20 mais recentes.</p>
      )}
      <ul className="flex flex-col divide-y divide-border border border-border bg-card">
        {ordenados(props.chamados, props.emFoco).map((chamado) => (
          <Chamado key={chamado.id} chamado={chamado} destaque={chamado.id === props.emFoco ? 'sim' : 'nao'} />
        ))}
      </ul>
    </>
  );
}

export function SeusChamados(props: {
  readonly leitura: SituacaoDaLeitura<ReadonlyArray<ChamadoDoUsuario>>;
  readonly emFoco: string | null;
  readonly aoTentarDeNovo: () => void;
}) {
  return (
    <section aria-labelledby="seus-chamados" className="flex flex-col gap-3 border-t border-border pt-4">
      <h3 id="seus-chamados" className="text-lg leading-[26px] font-semibold text-foreground">
        Seus chamados
      </h3>
      {props.leitura.tipo === 'carregando' ? (
        <p role="status" className="h-16 animate-pulse bg-secondary motion-reduce:animate-none">
          <span className="sr-only">Carregando os seus chamados…</span>
        </p>
      ) : null}
      {props.leitura.tipo === 'falhou' ? (
        <AvisoDeFalha erro={props.leitura.erro} aoTentar={props.aoTentarDeNovo} />
      ) : null}
      {props.leitura.tipo === 'pronta' ? (
        <ListaDosChamados chamados={props.leitura.valor} emFoco={props.emFoco} />
      ) : null}
    </section>
  );
}
