import type { VisitasDoPeriodo } from '@central/aplicacao';
import type { AcaoDoPlano, AlertaDaFazenda } from '@central/dominio';
import { SeloDeStatus } from '@central/ui';
import { Link } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CabecalhoDaPagina, CAMINHOS_DA_MAXIMA as C, LinkComoBotao, MolduraDaPagina } from '../../casca';
import {
  Cartao,
  ConteudoDaLeitura,
  GradeDeNumeros,
  nomeDoDia,
  Numero,
  textoDoDia,
  useFazendasDaCarteira,
} from '../../comum';
import { ClientesEmRisco } from '../componentes/ClientesEmRisco.tsx';
import { EntregasAtrasadas } from '../componentes/EntregasAtrasadas.tsx';
import { LinhaDaVisita } from '../componentes/LinhaDaVisita.tsx';
import { VisitasComFalha } from '../componentes/VisitasComFalha.tsx';
import { useMeuDia } from '../dados/leituras.ts';
import { estaVencida, SELO_DA_GRAVIDADE, seloDaAcao } from '../textos.ts';

export const prancheta = 'T-100' as const;

type Dia = VisitasDoPeriodo & {
  readonly alertas: ReadonlyArray<AlertaDaFazenda>;
  readonly acoes: ReadonlyArray<AcaoDoPlano>;
};
type NomeDaFazenda = { readonly nomeDaFazenda: (id: string) => string };

const LINHAS_NO_CARTAO = 4;

const BORDA_DA_GRAVIDADE: Readonly<Record<AlertaDaFazenda['gravidade'], string>> = {
  critico: 'border-l-status-danger',
  atencao: 'border-l-status-warning',
};

function LinkDoCartao(props: { readonly para: string; readonly children: string }) {
  return (
    <Link to={props.para} className="text-sm font-medium text-primary hover:underline">
      {props.children} →
    </Link>
  );
}

function AcoesDoCabecalho() {
  return (
    <div className="flex flex-wrap gap-2">
      <LinkComoBotao para={C.roteiro}>Roteiro da semana</LinkComoBotao>
      <Link
        to={C.agenda}
        className="inline-flex h-10 items-center bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors duration-150 hover:bg-success"
      >
        + Nova visita
      </Link>
    </div>
  );
}

function NumerosDoDia({ dia, hoje }: { readonly dia: Dia; readonly hoje: string }) {
  const visitas = [...dia.visitas, ...dia.ilegiveis];
  const deHoje = visitas.filter((visita) => visita.dia === hoje).length;
  const criticos = dia.alertas.filter(({ gravidade }) => gravidade === 'critico').length;
  const vencidas = dia.acoes.filter((acao) => estaVencida(acao, hoje)).length;
  const aValidar = dia.acoes.filter(({ situacao }) => situacao === 'feita').length;
  return (
    <GradeDeNumeros>
      <Numero rotulo="Visitas hoje" valor={String(deHoje)} detalhe={`${String(visitas.length)} na semana`} />
      <Numero
        rotulo="Alertas abertos"
        valor={String(dia.alertas.length)}
        detalhe={`${String(criticos)} críticos`}
        tom={criticos > 0 ? 'danger' : 'neutro'}
      />
      <Numero rotulo="Ações vencidas" valor={String(vencidas)} tom={vencidas > 0 ? 'warning' : 'ok'} />
      <Numero rotulo="Aguardando a sua validação" valor={String(aValidar)} tom={aValidar > 0 ? 'warning' : 'neutro'} />
    </GradeDeNumeros>
  );
}

function AgendaDeHoje({ visitas, ilegiveis, nomeDaFazenda }: NomeDaFazenda & VisitasDoPeriodo) {
  return (
    <Cartao titulo="Agenda de hoje" acao={<LinkDoCartao para={C.agenda}>Ver semana</LinkDoCartao>}>
      {visitas.length + ilegiveis.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma visita hoje.</p>
      ) : null}
      <VisitasComFalha visitas={ilegiveis} nomeDaFazenda={nomeDaFazenda} />
      {visitas.map((visita) => (
        <LinhaDaVisita key={visita.id} visita={visita} fazenda={nomeDaFazenda(visita.fazendaId)} />
      ))}
    </Cartao>
  );
}

function AlertasNovos({ alertas, nomeDaFazenda }: NomeDaFazenda & { readonly alertas: Dia['alertas'] }) {
  return (
    <Cartao
      titulo="Alertas abertos"
      acao={<LinkDoCartao para={C.alertas}>{`Todos (${String(alertas.length)})`}</LinkDoCartao>}
    >
      {alertas.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum alerta aberto.</p> : null}
      {alertas.slice(0, LINHAS_NO_CARTAO).map((alerta) => (
        <div
          key={alerta.id}
          className={`flex items-start gap-3 border-t border-l-3 border-t-border py-3 pl-3 ${BORDA_DA_GRAVIDADE[alerta.gravidade]}`}
        >
          <span className="w-20 shrink-0">
            <SeloDeStatus {...SELO_DA_GRAVIDADE[alerta.gravidade]} />
          </span>
          <span className="min-w-0 text-sm">
            <span className="block font-medium text-foreground">{alerta.titulo}</span>
            <span className="text-muted-foreground">{nomeDaFazenda(alerta.fazendaId)}</span>
          </span>
        </div>
      ))}
    </Cartao>
  );
}

function AcoesDoDia(props: NomeDaFazenda & { readonly acoes: Dia['acoes']; readonly hoje: string }) {
  return (
    <Cartao titulo="Ações vencidas" acao={<LinkDoCartao para={C.acoes}>Todas</LinkDoCartao>}>
      {props.acoes.length === 0 ? <p className="text-sm text-muted-foreground">Nada vencido.</p> : null}
      {props.acoes.slice(0, LINHAS_NO_CARTAO).map((acao) => (
        <div key={acao.id} className="flex items-start justify-between gap-3 border-t border-border py-3 text-sm">
          <span className="min-w-0">
            <span className="block font-medium">{acao.titulo}</span>
            <span className="text-muted-foreground">
              {props.nomeDaFazenda(acao.fazendaId)} · prazo {textoDoDia(acao.prazo)}
            </span>
          </span>
          <SeloDeStatus {...seloDaAcao(acao, props.hoje)} />
        </div>
      ))}
    </Cartao>
  );
}

function PainelDoDia({ dia, hoje }: { readonly dia: Dia; readonly hoje: string }) {
  const { nomeDaFazenda } = useFazendasDaCarteira();
  const ativas = dia.visitas.filter(({ situacao }) => situacao !== 'cancelada');
  const abertos = dia.alertas.filter(({ situacao }) => situacao === 'aberto');
  const pendentes = dia.acoes.filter((acao) => acao.situacao === 'feita' || estaVencida(acao, hoje));
  return (
    <>
      <NumerosDoDia dia={{ ...dia, visitas: ativas, alertas: abertos }} hoje={hoje} />
      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <AgendaDeHoje
          visitas={ativas.filter((visita) => visita.dia === hoje)}
          ilegiveis={dia.ilegiveis.filter((visita) => visita.dia === hoje)}
          nomeDaFazenda={nomeDaFazenda}
        />
        <div className="flex flex-col gap-6">
          <AlertasNovos alertas={abertos} nomeDaFazenda={nomeDaFazenda} />
          <AcoesDoDia acoes={pendentes} hoje={hoje} nomeDaFazenda={nomeDaFazenda} />
          <EntregasAtrasadas alertas={abertos} nomeDaFazenda={nomeDaFazenda} />
          <ClientesEmRisco />
        </div>
      </div>
    </>
  );
}

export function TelaMeuDia() {
  const { gestao } = useCasosDeUso();
  const hoje = gestao.hoje();
  const leitura = useMeuDia(hoje);
  return (
    <MolduraDaPagina>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <CabecalhoDaPagina sobretitulo={`${nomeDoDia(hoje)} · ${textoDoDia(hoje)}`} titulo="Meu dia" />
        <AcoesDoCabecalho />
      </div>
      <ConteudoDaLeitura leitura={leitura} rotulo="Carregando o seu dia">
        {(dia) => <PainelDoDia dia={dia} hoje={hoje} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
