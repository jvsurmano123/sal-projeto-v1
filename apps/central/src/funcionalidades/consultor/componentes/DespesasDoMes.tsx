import type { SituacaoDaDespesa } from '@central/dominio';
import { Botao, SeloDeStatus, TabelaDensa, type ColunaDaTabela } from '@central/ui';
import { Numero, textoDoNumero, textoEmReais } from '../../comum';
import type { DespesasDoMes, LancamentoDeDespesa } from '../tipos.ts';

const FORA_DO_REEMBOLSO: ReadonlyArray<SituacaoDaDespesa> = ['anulada', 'recusada'];

export function somar(lancamentos: ReadonlyArray<LancamentoDeDespesa>, campo: 'valor' | 'km') {
  return lancamentos
    .filter((lancamento) => !FORA_DO_REEMBOLSO.includes(lancamento.situacao))
    .reduce((soma, lancamento) => soma + (lancamento[campo] ?? 0), 0);
}

export function faltamComprovantes(lancamentos: ReadonlyArray<LancamentoDeDespesa>) {
  return lancamentos.filter(
    (lancamento) =>
      lancamento.situacao === 'lancada' &&
      lancamento.categoria !== 'km' &&
      lancamento.fotos === 0 &&
      !lancamento.semComprovante,
  ).length;
}

function Comprovante({ lancamento }: { readonly lancamento: LancamentoDeDespesa }) {
  if (lancamento.categoria === 'km') {
    return <SeloDeStatus estado="info" palavra={lancamento.fotos > 0 ? 'Foto do odômetro' : 'Km sem foto'} />;
  }
  if (lancamento.fotos > 0) return <SeloDeStatus estado="ok" palavra="Recibo" />;
  return <SeloDeStatus estado="warning" palavra="Sem comprovante" />;
}

type AoCorrigir = (lancamento: LancamentoDeDespesa) => void;

function Recusada(props: { readonly lancamento: LancamentoDeDespesa; readonly aoCorrigir: AoCorrigir }) {
  const { lancamento } = props;
  return (
    <span className="flex flex-col items-start gap-1">
      <SeloDeStatus estado="danger" palavra="Recusada" />
      {lancamento.motivo === null ? null : (
        <span className="text-[13px] leading-4 text-muted-foreground">{lancamento.motivo}</span>
      )}
      <Botao
        variante="texto"
        aria-label={`Corrigir e reenviar ${lancamento.tipo} de ${lancamento.dia}`}
        onClick={() => {
          props.aoCorrigir(lancamento);
        }}
      >
        Corrigir e reenviar
      </Botao>
    </span>
  );
}

function Situacao(props: { readonly lancamento: LancamentoDeDespesa; readonly aoCorrigir: AoCorrigir }) {
  const { lancamento } = props;
  switch (lancamento.situacao) {
    case 'lancada':
      return <SeloDeStatus estado="info" palavra="Lançada" />;
    case 'enviada':
      return <SeloDeStatus estado="info" palavra="Enviada" />;
    case 'aprovada':
      return <SeloDeStatus estado="ok" palavra="Aprovada" />;
    case 'recusada':
      return <Recusada lancamento={lancamento} aoCorrigir={props.aoCorrigir} />;
    case 'anulada':
      return <SeloDeStatus estado="offline" palavra="Anulada" />;
  }
}

function Canal({ lancamento }: { readonly lancamento: LancamentoDeDespesa }) {
  if (lancamento.partes.length > 0) {
    const repassadas = lancamento.partes.filter((parte) => parte.repassar).length;
    return (
      <span className="text-[13px] leading-4 text-muted-foreground">
        Rateio: {String(repassadas)} de {String(lancamento.partes.length)} repassada(s)
      </span>
    );
  }
  return (
    <span className="text-[13px] leading-4 text-muted-foreground">
      {lancamento.repassar ? 'Repassar ao cliente' : 'Absorver pela Máxima'}
    </span>
  );
}

const colunas = (aoCorrigir: AoCorrigir): ReadonlyArray<ColunaDaTabela<LancamentoDeDespesa>> => [
  { id: 'dia', titulo: 'Data', tipo: 'texto', celula: (linha) => linha.dia },
  { id: 'visita', titulo: 'Visita · cliente', tipo: 'texto', celula: (linha) => linha.visita },
  { id: 'tipo', titulo: 'Tipo', tipo: 'texto', celula: (linha) => linha.tipo },
  { id: 'detalhe', titulo: 'Detalhe', tipo: 'texto', celula: (linha) => linha.detalhe },
  { id: 'comprovante', titulo: 'Comprovante', tipo: 'texto', celula: (linha) => <Comprovante lancamento={linha} /> },
  {
    id: 'situacao',
    titulo: 'Situação',
    tipo: 'texto',
    celula: (linha) => <Situacao lancamento={linha} aoCorrigir={aoCorrigir} />,
  },
  { id: 'canal', titulo: 'Repasse', tipo: 'texto', celula: (linha) => <Canal lancamento={linha} /> },
  {
    id: 'valor',
    titulo: 'Valor',
    tipo: 'numero',
    celula: (linha) =>
      linha.valor === null ? <span className="text-muted-foreground">sem base</span> : textoEmReais(linha.valor),
  },
];

export function TabelaDasDespesas(props: {
  readonly lancamentos: ReadonlyArray<LancamentoDeDespesa>;
  readonly mes: string;
  readonly aoCorrigir: AoCorrigir;
}) {
  return (
    <TabelaDensa
      rotulo={`Despesas de ${props.mes}`}
      colunas={colunas(props.aoCorrigir)}
      linhas={props.lancamentos}
      chaveDaLinha={(linha) => linha.id}
      busca={{ rotulo: 'Buscar por cliente ou tipo', textoDaLinha: (linha) => `${linha.visita} ${linha.tipo}` }}
      contador={(linhas) => `${String(linhas.length)} lançamentos`}
      vazio="Nenhuma despesa lançada neste mês."
      total={(linhas) => ({ valor: textoEmReais(somar(linhas, 'valor')) })}
    />
  );
}

function detalheDoKm(km: number, valorPorKm: number | null) {
  if (valorPorKm === null) return 'sem km padrão publicado';
  return `${textoEmReais(valorPorKm)}/km = ${textoEmReais(km * valorPorKm)}`;
}

export function ResumoDasDespesas({ despesas }: { readonly despesas: DespesasDoMes }) {
  const pendentes = faltamComprovantes(despesas.lancamentos);
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Numero
        rotulo="Km rodados"
        valor={`${textoDoNumero(despesas.totais.km)} km`}
        detalhe={detalheDoKm(despesas.totais.km, despesas.valorPorKm)}
      />
      <Numero
        rotulo="Reembolso do mês"
        valor={textoEmReais(despesas.totais.valor)}
        detalhe={`${textoEmReais(despesas.totais.absorvido)} absorvidos pela Máxima`}
      />
      <Numero
        rotulo="Repassado ao cliente"
        valor={textoEmReais(despesas.totais.repassado)}
        detalhe="conta no extrato do cliente, não no custo da Máxima"
      />
      <Numero
        rotulo="Sem foto do recibo"
        valor={textoDoNumero(despesas.totais.semComprovante)}
        detalhe={
          pendentes > 0 ? `${String(pendentes)} sem foto e sem motivo: trava o envio` : 'Com motivo, não trava o envio'
        }
        tom={pendentes > 0 ? 'warning' : 'ok'}
      />
    </div>
  );
}
