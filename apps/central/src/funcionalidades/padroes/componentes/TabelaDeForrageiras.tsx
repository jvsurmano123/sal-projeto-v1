import type { LinhaDaForrageira } from '@central/aplicacao';
import { TabelaDensa, type ColunaDaTabela } from '@central/ui';
import { formatarNumero, textoDeQuantidade } from './formatos.ts';

function textoDoSuporte(linha: LinhaDaForrageira) {
  if (linha.suporte === 'sem_suporte') return 'sem suporte';
  return `${formatarNumero(linha.suporte.nasAguas)} · ${formatarNumero(linha.suporte.naSeca)}`;
}

function alturaDe(linha: LinhaDaForrageira, qual: 'entradaEmCm' | 'saidaEmCm') {
  const { alturas } = linha.parametros;
  return alturas === 'sem_altura' ? '—' : formatarNumero(alturas[qual]);
}

const COLUNAS: readonly ColunaDaTabela<LinhaDaForrageira>[] = [
  {
    id: 'forrageira',
    titulo: 'Forrageira',
    tipo: 'texto',
    celula: (linha) => (
      <span className="flex flex-col">
        <span className="font-semibold text-foreground">{linha.nome}</span>
        <span className="text-xs leading-4 text-muted-foreground">{linha.sigla}</span>
      </span>
    ),
    ordenarPor: (linha) => linha.nome,
  },
  {
    id: 'producao',
    titulo: 'Produção',
    tipo: 'numero',
    celula: (linha) => formatarNumero(linha.parametros.producaoPotencial),
    ordenarPor: (linha) => linha.parametros.producaoPotencial,
  },
  {
    id: 'diferimento',
    titulo: 'Diferimento',
    tipo: 'numero',
    celula: (linha) => formatarNumero(linha.parametros.diferimento),
    ordenarPor: (linha) => linha.parametros.diferimento,
  },
  {
    id: 'densidade',
    titulo: 'Densidade',
    tipo: 'numero',
    celula: (linha) => formatarNumero(linha.parametros.densidadeEmKgMsPorCm),
  },
  {
    id: 'safra',
    titulo: 'Safra dias',
    tipo: 'numero',
    celula: (linha) => formatarNumero(linha.parametros.diasDeSafra),
  },
  { id: 'entrada', titulo: 'Entrada cm', tipo: 'numero', celula: (linha) => alturaDe(linha, 'entradaEmCm') },
  { id: 'saida', titulo: 'Saída cm', tipo: 'numero', celula: (linha) => alturaDe(linha, 'saidaEmCm') },
];

export function TabelaDeForrageiras(props: {
  readonly linhas: ReadonlyArray<LinhaDaForrageira>;
  readonly tituloDoSuporte: string;
}) {
  const colunas: readonly ColunaDaTabela<LinhaDaForrageira>[] = [
    ...COLUNAS,
    { id: 'suporte', titulo: props.tituloDoSuporte, tipo: 'numero', celula: textoDoSuporte },
  ];
  return (
    <TabelaDensa
      rotulo="Forrageiras publicadas"
      colunas={colunas}
      linhas={props.linhas}
      chaveDaLinha={(linha) => linha.nome}
      busca={{ rotulo: 'Buscar forrageira', textoDaLinha: (linha) => `${linha.nome} ${linha.sigla}` }}
      contador={(linhas) => textoDeQuantidade(linhas.length, 'forrageira', 'forrageiras')}
      vazio="Nenhuma forrageira com esse nome."
    />
  );
}
