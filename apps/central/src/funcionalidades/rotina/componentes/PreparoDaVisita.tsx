import {
  acoesDoPreparo,
  falha,
  roteiroVigente,
  textoDasMedidas,
  type AcaoNoPreparoComEstado,
  type PreparoDaVisita as Preparo,
  type RoteiroPublicado,
  type Visita,
} from '@central/dominio';
import { SeloDeStatus } from '@central/ui';
import { useCallback, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CAMINHOS_DA_MAXIMA as C } from '../../casca';
import { Cartao, ConteudoDaLeitura, diasEntre, textoDoDia, useLeitura } from '../../comum';
import { contar, diaEMesDe, SELO_DA_GRAVIDADE, SELO_DO_ITEM } from '../textos.ts';
import { caminhoDaVisita } from './LinhaDaVisita.tsx';
import { Chegada, type PropsDaVisita } from './PassosDaVisita.tsx';

const SEM_VISITA_ENTREGUE = 'Nenhuma visita entregue antes desta.';
const FIM_DO_DIA = 'T23:59:59-04:00';

function LinhaDoPreparo(props: {
  readonly para: string;
  readonly titulo: string;
  readonly detalhe: string;
  readonly selo: ReactNode;
}) {
  return (
    <li className="border-t border-border">
      <Link
        to={props.para}
        className="flex min-h-11 flex-wrap items-start justify-between gap-x-3 gap-y-1 py-3 text-sm hover:bg-secondary"
      >
        <span className="min-w-0 grow basis-40">
          <span className="block font-medium break-words text-foreground">{props.titulo}</span>
          {props.detalhe === '' ? null : (
            <span className="block break-words text-muted-foreground">{props.detalhe}</span>
          )}
        </span>
        {props.selo}
      </Link>
    </li>
  );
}

function SeloDaAcaoAnterior({ acao, hoje }: { readonly acao: AcaoNoPreparoComEstado; readonly hoje: string }) {
  switch (acao.estado) {
    case 'vencida':
      return (
        <SeloDeStatus estado="danger" palavra={`Vencida há ${contar(diasEntre(acao.prazo, hoje), 'dia', 'dias')}`} />
      );
    case 'feita_a_conferir':
      return <SeloDeStatus estado="warning" palavra="Feita · validar" />;
    case 'aberta':
      return <SeloDeStatus estado="info" palavra="Aberta" />;
    case 'cumprida':
      return <SeloDeStatus estado="ok" palavra="Validada" />;
  }
}

function Combinados({ preparo, hoje }: { readonly preparo: Preparo; readonly hoje: string }) {
  const acoes = acoesDoPreparo(preparo, hoje);
  const semHistorico = !preparo.temVisitaAnterior && acoes.length === 0;
  const cumprido = acoes.every(({ estado }) => estado === 'cumprida');
  return (
    <Cartao titulo="O que ficou combinado">
      {cumprido ? (
        <p className="text-sm">{semHistorico ? 'Nada combinado antes.' : 'Tudo o que foi combinado está cumprido.'}</p>
      ) : null}
      <ul>
        {acoes.map((acao) => (
          <LinhaDoPreparo
            key={acao.id}
            para={`${C.acoes}?acao=${encodeURIComponent(acao.id)}`}
            titulo={acao.titulo}
            detalhe={`${acao.responsavel} · prazo ${textoDoDia(acao.prazo).slice(0, 5)}`}
            selo={<SeloDaAcaoAnterior acao={acao} hoje={hoje} />}
          />
        ))}
      </ul>
    </Cartao>
  );
}

function UltimaVisita({ ultima }: { readonly ultima: Preparo['ultima'] }) {
  if (ultima === null) {
    return (
      <Cartao titulo="Última visita">
        <p className="text-sm text-muted-foreground">{SEM_VISITA_ENTREGUE}</p>
      </Cartao>
    );
  }
  const relatorio = `${caminhoDaVisita(ultima.visitaId)}/relatorio`;
  return (
    <Cartao titulo="Última visita">
      <p className="text-sm text-muted-foreground">
        {`${textoDoDia(ultima.dia)} · relatório entregue em ${diaEMesDe(ultima.entregueEm)}`}
      </p>
      <p className="text-sm whitespace-pre-line">{ultima.resumo}</p>
      {ultima.itens === null ? (
        <p className="text-sm text-muted-foreground">
          As respostas desta visita não abriram. Os dados estão guardados.
        </p>
      ) : null}
      <ul>
        {(ultima.itens ?? []).map((item) => (
          <LinhaDoPreparo
            key={item.chave}
            para={relatorio}
            titulo={item.pergunta}
            detalhe={[textoDasMedidas(item), item.observacao].filter((texto) => texto !== '').join(' · ')}
            selo={item.situacao === null ? null : <SeloDeStatus {...SELO_DO_ITEM[item.situacao]} />}
          />
        ))}
      </ul>
      <Link to={relatorio} className="flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
        Abrir relatório →
      </Link>
    </Cartao>
  );
}

function AlertasDoPreparo({ alertas }: Pick<Preparo, 'alertas'>) {
  return (
    <Cartao titulo="Alertas abertos">
      {alertas.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum alerta aberto.</p> : null}
      <ul>
        {alertas.map((alerta) => (
          <LinhaDoPreparo
            key={alerta.id}
            para={`${C.alertas}?alerta=${encodeURIComponent(alerta.id)}`}
            titulo={alerta.titulo}
            detalhe={`${alerta.detalhe} · desde ${diaEMesDe(alerta.abertoEm)}`}
            selo={<SeloDeStatus {...SELO_DA_GRAVIDADE[alerta.gravidade]} />}
          />
        ))}
      </ul>
    </Cartao>
  );
}

export function PreparoDaVisita({ id: visitaId, fazendaId }: Pick<Visita, 'id' | 'fazendaId'>) {
  const { gestao } = useCasosDeUso();
  const leitura = useLeitura(
    useCallback(
      () =>
        gestao.lerPreparoDaVisita?.({ fazendaId, visitaId }) ?? Promise.resolve(falha({ codigo: 'falha_no_servidor' })),
      [gestao, fazendaId, visitaId],
    ),
  );
  return (
    <ConteudoDaLeitura leitura={leitura} rotulo="Carregando o preparo">
      {(preparo) => (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Combinados preparo={preparo} hoje={gestao.hoje()} />
          <div className="flex min-w-0 flex-col gap-6">
            <UltimaVisita ultima={preparo.ultima} />
            <AlertasDoPreparo alertas={preparo.alertas} />
          </div>
        </div>
      )}
    </ConteudoDaLeitura>
  );
}

function versaoDeHoje(publicados: ReadonlyArray<RoteiroPublicado>, hoje: string) {
  const vigente = roteiroVigente(publicados, Date.parse(`${hoje}${FIM_DO_DIA}`));
  return vigente === null ? {} : { roteiroVersaoId: vigente.versaoId };
}

export function ChegadaComRoteiro({ visita, aoEnviar }: PropsDaVisita) {
  const { gestao } = useCasosDeUso();
  const { situacao } = useLeitura(
    useCallback(
      () => gestao.lerRoteirosPublicados?.() ?? Promise.resolve(falha({ codigo: 'falha_no_servidor' })),
      [gestao],
    ),
  );
  const versao = situacao.tipo === 'pronta' ? versaoDeHoje(situacao.valor, gestao.hoje()) : {};
  const espera = situacao.tipo === 'carregando' ? 'Carregando o roteiro' : undefined;
  return <Chegada visita={visita} aoEnviar={aoEnviar} espera={espera} {...versao} />;
}
