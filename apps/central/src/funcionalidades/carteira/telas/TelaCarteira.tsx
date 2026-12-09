import type { FazendaDaCarteira } from '@central/aplicacao';
import { Botao, TabelaDensa, type ColunaDaTabela } from '@central/ui';
import { Link } from 'react-router';
import { AvisoDaTela, CabecalhoDaPagina, MolduraDaPagina } from '../../casca';
import { enderecoDaFazenda, localDaFazenda, plural } from '../caminhos.ts';
import { FalhaDaLeitura } from '../componentes/FalhaDaLeitura.tsx';
import { useCarteira, type LeituraDaCarteira } from '../dados/ProvedorDaCarteira.tsx';

export const prancheta = 'T-101' as const;

const COLUNAS: ReadonlyArray<ColunaDaTabela<FazendaDaCarteira>> = [
  {
    id: 'fazenda',
    titulo: 'Fazenda',
    tipo: 'texto',
    ordenarPor: (fazenda) => fazenda.nome,
    celula: (fazenda) => (
      <Link
        to={enderecoDaFazenda(fazenda.fazendaId)}
        className="font-medium text-foreground underline-offset-2 hover:text-primary hover:underline"
      >
        {fazenda.nome}
      </Link>
    ),
  },
  {
    id: 'cliente',
    titulo: 'Cliente',
    tipo: 'texto',
    ordenarPor: (fazenda) => fazenda.clienteNome,
    celula: (fazenda) => fazenda.clienteNome,
  },
  {
    id: 'local',
    titulo: 'Município',
    tipo: 'texto',
    celula: (fazenda) => localDaFazenda(fazenda) || '—',
  },
];

function resumoDa(leitura: LeituraDaCarteira) {
  if (leitura.tipo !== 'pronta') return undefined;
  const { carteira } = leitura;
  return `${plural(carteira.totalDeClientes, 'cliente', 'clientes')} · ${plural(carteira.fazendas.length, 'fazenda', 'fazendas')}`;
}

function ConteudoDaCarteira() {
  const { leitura, tentarDeNovo } = useCarteira();
  if (leitura.tipo === 'falhou') {
    return <FalhaDaLeitura erro={leitura.erro} oQue="A carteira" aoTentarDeNovo={tentarDeNovo} />;
  }
  if (leitura.tipo === 'pronta' && leitura.carteira.fazendas.length === 0) {
    return (
      <AvisoDaTela
        nivel={2}
        titulo="Sua carteira está vazia"
        acoes={
          <Botao variante="secundario" onClick={tentarDeNovo}>
            Atualizar a carteira
          </Botao>
        }
      >
        O gestor ainda não passou clientes para você. Quando a atribuição entrar, as fazendas aparecem aqui.
      </AvisoDaTela>
    );
  }
  return (
    <TabelaDensa
      rotulo="Fazendas da carteira"
      colunas={COLUNAS}
      linhas={leitura.tipo === 'pronta' ? leitura.carteira.fazendas : []}
      chaveDaLinha={(fazenda) => fazenda.fazendaId}
      busca={{
        rotulo: 'Buscar cliente ou fazenda…',
        textoDaLinha: (fazenda) => `${fazenda.nome} ${fazenda.clienteNome} ${localDaFazenda(fazenda)}`,
      }}
      contador={(linhas) => plural(linhas.length, 'fazenda', 'fazendas')}
      vazio="Nenhuma fazenda da carteira com esse nome."
      situacao={leitura.tipo === 'carregando' ? 'carregando' : 'pronta'}
    />
  );
}

export function TelaCarteira() {
  const { leitura } = useCarteira();
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo="Rotina" titulo="Carteira">
        {resumoDa(leitura)}
      </CabecalhoDaPagina>
      <p>Dados de exemplo</p>
      <ConteudoDaCarteira />
    </MolduraDaPagina>
  );
}
