import type { SugestaoDaTelaDeRotina } from '@central/aplicacao';
import { Botao, SeloDeStatus } from '@central/ui';
import { destinoDaAcao } from './destinos.ts';
import { LinkDeTexto } from './LinkDeTexto.tsx';

function Descricao({ sugestao }: { readonly sugestao: SugestaoDaTelaDeRotina }) {
  const partes = sugestao.destaque === '' ? [sugestao.descricao] : sugestao.descricao.split(sugestao.destaque);
  return (
    <p className="text-sm leading-5 text-muted-foreground">
      {partes[0]}
      {partes.length > 1 ? <strong className="text-foreground">{sugestao.destaque}</strong> : null}
      {partes.slice(1).join(sugestao.destaque)}
    </p>
  );
}

function SituacaoNaFazenda({ sugestao }: { readonly sugestao: SugestaoDaTelaDeRotina }) {
  if (sugestao.situacao === 'sugerida') {
    return <SeloDeStatus estado="info" palavra="Aguardando a fazenda" />;
  }
  return (
    <div className="flex flex-col gap-1.5">
      <SeloDeStatus estado="danger" palavra="Recusada pela fazenda" />
      {sugestao.motivoDaFazenda === null || sugestao.motivoDaFazenda === undefined ? null : (
        <p className="text-sm leading-5 text-foreground">Motivo: {sugestao.motivoDaFazenda}</p>
      )}
    </div>
  );
}

export function LinhaDaSugestao(props: {
  readonly fazendaId: string;
  readonly sugestao: SugestaoDaTelaDeRotina;
  readonly aoAgir: (acao: string) => void;
}) {
  const { sugestao } = props;
  const destinoPrincipal = destinoDaAcao(props.fazendaId, sugestao.acaoPrincipal);
  return (
    <li className="flex flex-col gap-4 border-t border-border p-4 first:border-t-0 lg:flex-row lg:items-start lg:p-5">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <SeloDeStatus estado={sugestao.origem === 'regra' ? 'warning' : 'info'} palavra={sugestao.rotuloDaOrigem} />
        <h3 className="text-base leading-6 font-semibold text-foreground">{sugestao.titulo}</h3>
        <Descricao sugestao={sugestao} />
      </div>
      <div className="flex flex-col gap-1 lg:w-56 lg:items-end lg:text-right">
        <span className="text-xs leading-4 text-muted-foreground">{sugestao.sugestaoRotulo}</span>
        <span className="text-xl leading-7 font-semibold text-foreground tabular-nums">{sugestao.sugestaoTexto}</span>
      </div>
      {sugestao.situacao === 'sugerida' || sugestao.situacao === 'recusada' ? (
        <div className="flex flex-col items-start gap-2 lg:w-52">
          <SituacaoNaFazenda sugestao={sugestao} />
        </div>
      ) : (
        <AcoesDaSugestao {...props} destinoPrincipal={destinoPrincipal} />
      )}
    </li>
  );
}

function AcoesDaSugestao(props: {
  readonly sugestao: SugestaoDaTelaDeRotina;
  readonly destinoPrincipal: string | undefined;
  readonly aoAgir: (acao: string) => void;
}) {
  const { sugestao, destinoPrincipal } = props;
  return (
    <>
      <div className="flex flex-col items-stretch gap-2 lg:w-52">
        {destinoPrincipal === undefined ? (
          <Botao
            variante={sugestao.origem === 'regra' ? 'primario' : 'secundario'}
            className="h-11 justify-center lg:h-10"
            onClick={() => {
              props.aoAgir(sugestao.acaoPrincipal);
            }}
          >
            {sugestao.acaoPrincipal}
          </Botao>
        ) : (
          <LinkDeTexto para={destinoPrincipal} forma="secundario">
            {sugestao.acaoPrincipal}
          </LinkDeTexto>
        )}
        <div className="flex flex-wrap justify-center gap-x-3">
          {sugestao.acoesSecundarias.map((acao) => (
            <Botao
              key={acao}
              variante="texto"
              aria-label={`${acao} · ${sugestao.id}`}
              onClick={() => {
                props.aoAgir(acao);
              }}
            >
              {acao}
            </Botao>
          ))}
        </div>
      </div>
    </>
  );
}
