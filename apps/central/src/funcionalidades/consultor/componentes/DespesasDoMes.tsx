import { SeloDeStatus, TabelaDensa, type ColunaDaTabela } from '@central/ui';
import { Numero, textoDoNumero, textoEmReais } from '../../comum';
import type { LancamentoDeDespesa } from '../tipos.ts';

export function somar(lancamentos: ReadonlyArray<LancamentoDeDespesa>, campo: 'valor' | 'km') {
  return lancamentos.reduce((soma, lancamento) => soma + (lancamento[campo] ?? 0), 0);
}

export function semComprovante(lancamentos: ReadonlyArray<LancamentoDeDespesa>) {
  return lancamentos.filter((lancamento) => lancamento.fotos === 0).length;
}

const COLUNAS: ReadonlyArray<ColunaDaTabela<LancamentoDeDespesa>> = [
  { id: 'dia', titulo: 'Data', tipo: 'texto', celula: (linha) => linha.dia },
  { id: 'visita', titulo: 'Visita · cliente', tipo: 'texto', celula: (linha) => linha.visita },
  { id: 'tipo', titulo: 'Tipo', tipo: 'texto', celula: (linha) => linha.tipo },
  { id: 'detalhe', titulo: 'Detalhe', tipo: 'texto', celula: (linha) => linha.detalhe },
  {
    id: 'comprovante',
    titulo: 'Comprovante',
    tipo: 'texto',
    celula: (linha) =>
      linha.fotos > 0 ? (
        <SeloDeStatus estado="ok" palavra={`${String(linha.fotos)} foto(s)`} />
      ) : (
        <SeloDeStatus estado="warning" palavra="Falta foto" />
      ),
  },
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
}) {
  return (
    <TabelaDensa
      rotulo={`Despesas de ${props.mes}`}
      colunas={COLUNAS}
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
  if (valorPorKm === null) return 'sem valor por km definido';
  return `${textoEmReais(valorPorKm)}/km = ${textoEmReais(km * valorPorKm)}`;
}

export function ResumoDasDespesas(props: {
  readonly lancamentos: ReadonlyArray<LancamentoDeDespesa>;
  readonly valorPorKm: number | null;
}) {
  const { lancamentos } = props;
  const km = somar(lancamentos, 'km');
  const viagem = somar(
    lancamentos.filter((lancamento) => lancamento.km === 0),
    'valor',
  );
  const faltam = semComprovante(lancamentos);
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Numero
        rotulo="Km rodados (odômetro)"
        valor={`${textoDoNumero(km)} km`}
        detalhe={detalheDoKm(km, props.valorPorKm)}
      />
      <Numero rotulo="Despesas de viagem" valor={textoEmReais(viagem)} detalhe="pedágio, hospedagem e alimentação" />
      <Numero
        rotulo="Sem comprovante"
        valor={textoDoNumero(faltam)}
        detalhe={faltam > 0 ? 'Anexe a foto antes de enviar' : 'Tudo com comprovante'}
        tom={faltam > 0 ? 'warning' : 'ok'}
      />
    </div>
  );
}
