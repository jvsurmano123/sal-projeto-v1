import { TabelaDensa, type ColunaDaTabela } from '@central/ui';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, textoDoNumero, textoEmReais } from '../../comum';
import { TelaDaFazenda, usePermissoes } from '../componentes/TelaDaFazenda.tsx';
import type { CompraPrevista, EstoqueDaFazenda, SaldoDeEstoque } from '../tipos.ts';

export const prancheta = 'T-405' as const;

function colunasDasCompras(preco: 'com_preco' | 'sem_preco'): ReadonlyArray<ColunaDaTabela<CompraPrevista>> {
  const base: ReadonlyArray<ColunaDaTabela<CompraPrevista>> = [
    { id: 'insumo', titulo: 'Insumo', tipo: 'texto', celula: (linha) => linha.insumo },
    { id: 'data', titulo: 'Comprar até', tipo: 'texto', celula: (linha) => linha.dataLimite },
    { id: 'quantidade', titulo: 'Quantidade', tipo: 'numero', celula: (linha) => linha.quantidade },
    { id: 'dias', titulo: 'Dias que dura', tipo: 'numero', celula: (linha) => textoDoNumero(linha.diasQueDura) },
  ];
  if (preco === 'sem_preco') return base;
  return [
    ...base,
    {
      id: 'custo',
      titulo: 'Custo estimado',
      tipo: 'numero',
      celula: (linha) => `≈ ${textoEmReais(linha.custoEstimado)}`,
    },
  ];
}

function colunasDosSaldos(preco: 'com_preco' | 'sem_preco'): ReadonlyArray<ColunaDaTabela<SaldoDeEstoque>> {
  const base: ReadonlyArray<ColunaDaTabela<SaldoDeEstoque>> = [
    { id: 'insumo', titulo: 'Insumo', tipo: 'texto', celula: (linha) => linha.insumo },
    { id: 'saldo', titulo: 'Saldo', tipo: 'numero', celula: (linha) => linha.saldo },
    { id: 'uso', titulo: 'Uso por dia', tipo: 'numero', celula: (linha) => linha.usoPorDia },
    { id: 'dias', titulo: 'Dias restantes', tipo: 'numero', celula: (linha) => textoDoNumero(linha.diasRestantes) },
  ];
  if (preco === 'sem_preco') return base;
  return [
    ...base,
    { id: 'custo', titulo: 'Custo médio', tipo: 'numero', celula: (linha) => textoEmReais(linha.custoMedio) },
  ];
}

function CorpoDoEstoque({ estoque }: { readonly estoque: EstoqueDaFazenda }) {
  const { vePreco } = usePermissoes();
  const preco = vePreco ? 'com_preco' : 'sem_preco';
  return (
    <>
      {vePreco ? null : (
        <p className="border-l-3 border-status-info bg-status-info-soft p-3 text-sm">
          O seu papel não vê preços. Quantidades e dias de estoque aparecem normalmente.
        </p>
      )}
      <Cartao titulo="Próximas compras">
        <TabelaDensa
          rotulo="Próximas compras"
          colunas={colunasDasCompras(preco)}
          linhas={estoque.compras}
          chaveDaLinha={(linha) => linha.id}
          busca={{ rotulo: 'Buscar compra', textoDaLinha: (linha) => linha.insumo }}
          contador={(linhas) => `${String(linhas.length)} compras`}
          vazio="Nenhuma compra prevista."
        />
      </Cartao>
      <Cartao titulo="Saldos">
        <TabelaDensa
          rotulo="Saldos de estoque"
          colunas={colunasDosSaldos(preco)}
          linhas={estoque.saldos}
          chaveDaLinha={(linha) => linha.id}
          busca={{ rotulo: 'Buscar insumo', textoDaLinha: (linha) => linha.insumo }}
          contador={(linhas) => `${String(linhas.length)} insumos`}
          vazio="Nenhum insumo em estoque."
        />
      </Cartao>
    </>
  );
}

export function TelaEstoque() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda
      ler={exemplos.fazenda.lerEstoque}
      area="Operação"
      titulo="Estoque e compras"
      descricao="Saldos, uso por dia e o que comprar."
    >
      {(estoque) => <CorpoDoEstoque estoque={estoque} />}
    </TelaDaFazenda>
  );
}
