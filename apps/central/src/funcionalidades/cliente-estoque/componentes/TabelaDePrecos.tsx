import type { PrecoDoClienteDaTelaDeEstoque } from '@central/aplicacao';
import { Botao, SeloDeStatus } from '@central/ui';
import { TabelaDeLeitura, type ColunaDeLeitura } from '../../cliente/index.ts';
import { idadeEmMeses, reais } from './formatacao.ts';

type Linha = PrecoDoClienteDaTelaDeEstoque;

function SituacaoDoPreco(props: { readonly linha: Linha; readonly hojeIso: string; readonly limite: number }) {
  const { linha } = props;
  if (linha.tabelaMaxima !== null && linha.preco > linha.tabelaMaxima) {
    return <SeloDeStatus estado="danger" palavra="Acima da tabela" />;
  }
  if (idadeEmMeses(linha.valeDesdeIso, props.hojeIso) >= props.limite) {
    return <SeloDeStatus estado="warning" palavra="Desatualizado" />;
  }
  return <SeloDeStatus estado="ok" palavra="Em dia" />;
}

function dataBr(iso: string) {
  const [ano = '', mes = '', dia = ''] = iso.split('-');
  return `${dia}/${mes}/${ano}`;
}

export function TabelaDePrecos(props: {
  readonly precos: readonly Linha[];
  readonly hojeIso: string;
  readonly limiteDeIdadeEmMeses: number;
  readonly aoVerHistorico: (linha: Linha) => void;
}) {
  const colunas: ColunaDeLeitura<Linha>[] = [
    { id: 'insumo', titulo: 'Insumo', tipo: 'texto', celula: (linha) => linha.insumo },
    { id: 'preco', titulo: 'Preço', tipo: 'numero', celula: (linha) => `${reais(linha.preco)} / ${linha.unidade}` },
    {
      id: 'maxima',
      titulo: 'Tabela Máxima',
      tipo: 'numero',
      celula: (linha) =>
        linha.tabelaMaxima === null ? (
          <span className="text-muted-foreground">sem tabela</span>
        ) : (
          `${reais(linha.tabelaMaxima)} / ${linha.unidade}`
        ),
    },
    { id: 'desde', titulo: 'Vale desde', tipo: 'texto', celula: (linha) => dataBr(linha.valeDesdeIso) },
    { id: 'fornecedor', titulo: 'Fornecedor', tipo: 'texto', celula: (linha) => linha.fornecedor },
    {
      id: 'situacao',
      titulo: 'Situação',
      tipo: 'texto',
      celula: (linha) => (
        <SituacaoDoPreco linha={linha} hojeIso={props.hojeIso} limite={props.limiteDeIdadeEmMeses} />
      ),
    },
    {
      id: 'historico',
      titulo: 'Histórico',
      tipo: 'texto',
      celula: (linha) => (
        <Botao
          variante="texto"
          aria-label={`Ver histórico de ${linha.insumo}`}
          onClick={() => {
            props.aoVerHistorico(linha);
          }}
        >
          Ver histórico
        </Botao>
      ),
    },
  ];
  return (
    <TabelaDeLeitura
      rotulo="Tabela de preços do cliente"
      colunas={colunas}
      linhas={props.precos}
      chaveDaLinha={(linha) => linha.id}
      vazio="Nenhum preço cadastrado. Lance o primeiro preço para calcular custos."
    />
  );
}
