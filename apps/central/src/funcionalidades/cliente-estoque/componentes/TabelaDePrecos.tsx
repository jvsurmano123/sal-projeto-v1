import type { PrecoDoClienteDaTelaDeEstoque } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { TriangleAlert } from 'lucide-react';
import { TabelaDeLeitura, type ColunaDeLeitura } from '../../cliente/index.ts';
import { idadeEmMeses, reaisCompactos } from './formatacao.ts';

type Linha = PrecoDoClienteDaTelaDeEstoque;

function dataBr(iso: string) {
  const [ano = '', mes = '', dia = ''] = iso.split('-');
  return `${dia}/${mes}/${ano}`;
}

function ValeDesde(props: { readonly linha: Linha; readonly velho: 'sim' | 'nao' }) {
  if (props.velho === 'nao') return <>{dataBr(props.linha.valeDesdeIso)}</>;
  return (
    <span className="inline-flex items-center gap-1.5 text-status-warning">
      <TriangleAlert aria-hidden="true" className="size-3.5 shrink-0" />
      {`${dataBr(props.linha.valeDesdeIso)} · velho`}
    </span>
  );
}

function rotuloDasVersoes(quantidade: number) {
  return `${String(quantidade)} ${quantidade === 1 ? 'versão' : 'versões'} →`;
}

export function TabelaDePrecos(props: {
  readonly precos: readonly Linha[];
  readonly hojeIso: string;
  readonly limiteDeIdadeEmMeses: number;
  readonly aoVerHistorico: (linha: Linha) => void;
}) {
  const colunas: ColunaDeLeitura<Linha>[] = [
    { id: 'insumo', titulo: 'Insumo', tipo: 'texto', celula: (linha) => linha.insumo },
    { id: 'unidade', titulo: 'Unidade', tipo: 'texto', celula: (linha) => linha.unidade },
    { id: 'preco', titulo: 'Preço', tipo: 'numero', celula: (linha) => reaisCompactos(linha.preco) },
    {
      id: 'maxima',
      titulo: 'Tabela Máxima',
      tipo: 'numero',
      celula: (linha) => (
        <span className="text-muted-foreground">
          {linha.tabelaMaxima === null ? '—' : reaisCompactos(linha.tabelaMaxima)}
        </span>
      ),
    },
    {
      id: 'desde',
      titulo: 'Vale desde',
      tipo: 'texto',
      celula: (linha) => (
        <ValeDesde
          linha={linha}
          velho={idadeEmMeses(linha.valeDesdeIso, props.hojeIso) >= props.limiteDeIdadeEmMeses ? 'sim' : 'nao'}
        />
      ),
    },
    { id: 'fornecedor', titulo: 'Fornecedor', tipo: 'texto', celula: (linha) => linha.fornecedor },
    {
      id: 'historico',
      titulo: 'Histórico',
      tipo: 'numero',
      celula: (linha) => (
        <Botao
          variante="texto"
          className="h-6"
          aria-label={`Ver histórico de ${linha.insumo}`}
          onClick={() => {
            props.aoVerHistorico(linha);
          }}
        >
          {rotuloDasVersoes(linha.historico.length)}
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
