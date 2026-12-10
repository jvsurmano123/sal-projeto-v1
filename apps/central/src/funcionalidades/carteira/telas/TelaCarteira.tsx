import { Botao, TabelaDensa } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDaTela, CabecalhoDaPagina, MolduraDaPagina } from '../../casca';
import { plural } from '../caminhos.ts';
import { colunasDaCarteira } from '../componentes/colunasDaCarteira.tsx';
import { FiltroDaCarteira, filtrar, type Filtro } from '../componentes/FiltroDaCarteira.tsx';
import { FalhaDaLeitura } from '../componentes/FalhaDaLeitura.tsx';
import { useCarteira, type LeituraDaCarteira } from '../dados/ProvedorDaCarteira.tsx';
import type { AreaDaSaude } from '@central/dominio';

export const prancheta = 'T-101' as const;

function resumoDa(leitura: LeituraDaCarteira) {
  if (leitura.tipo !== 'pronta') return undefined;
  const { clientes } = leitura.carteira;
  const notas = clientes.flatMap((cliente) => (cliente.saude === null ? [] : [cliente.saude]));
  const media = notas.length === 0 ? null : Math.round(notas.reduce((soma, nota) => soma + nota, 0) / notas.length);
  const fazendas = clientes.reduce((soma, cliente) => soma + cliente.fazendas, 0);
  const partes = [plural(clientes.length, 'cliente', 'clientes'), plural(fazendas, 'fazenda', 'fazendas')];
  if (media !== null) partes.push(`saúde média ${String(media)}`);
  return partes.join(' · ');
}

function CarteiraVazia({ aoAtualizar }: { readonly aoAtualizar: () => void }) {
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo="Rotina" titulo="Carteira" />
      <AvisoDaTela
        nivel={2}
        titulo="Sua carteira está vazia"
        acoes={
          <Botao variante="secundario" onClick={aoAtualizar}>
            Atualizar a carteira
          </Botao>
        }
      >
        O gestor ainda não passou clientes para você. Quando a atribuição entrar, os clientes aparecem aqui.
      </AvisoDaTela>
    </MolduraDaPagina>
  );
}

function CarteiraQueFalhou({
  leitura,
  aoTentar,
}: {
  readonly leitura: LeituraDaCarteira;
  readonly aoTentar: () => void;
}) {
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo="Rotina" titulo="Carteira" />
      {leitura.tipo === 'falhou' ? (
        <FalhaDaLeitura erro={leitura.erro} oQue="A carteira" aoTentarDeNovo={aoTentar} />
      ) : null}
    </MolduraDaPagina>
  );
}

export function TelaCarteira() {
  const { leitura, tentarDeNovo } = useCarteira();
  const { gestao } = useCasosDeUso();
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [area, setArea] = useState<AreaDaSaude | ''>('');

  if (leitura.tipo === 'falhou') return <CarteiraQueFalhou leitura={leitura} aoTentar={tentarDeNovo} />;
  if (leitura.tipo === 'pronta' && leitura.carteira.clientes.length === 0) {
    return <CarteiraVazia aoAtualizar={tentarDeNovo} />;
  }
  const clientes = leitura.tipo === 'pronta' ? leitura.carteira.clientes : [];
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo="Rotina" titulo="Carteira">
        {resumoDa(leitura)}
      </CabecalhoDaPagina>
      <FiltroDaCarteira clientes={clientes} filtro={filtro} aoFiltrar={setFiltro} area={area} aoFiltrarArea={setArea} />
      <TabelaDensa
        rotulo="Clientes da carteira"
        colunas={colunasDaCarteira(gestao.hoje())}
        linhas={filtrar(clientes, filtro, area)}
        chaveDaLinha={(cliente) => cliente.clienteId}
        busca={{
          rotulo: 'Buscar cliente ou fazenda…',
          textoDaLinha: (cliente) => `${cliente.clienteNome} ${cliente.fazendaIds.join(' ')}`,
        }}
        contador={(linhas) => plural(linhas.length, 'cliente', 'clientes')}
        vazio="Nenhum cliente da carteira com esse filtro."
        situacao={leitura.tipo === 'carregando' ? 'carregando' : 'pronta'}
      />
      <p className="text-xs leading-4 text-muted-foreground">
        Nota de saúde do consultor = resultados + alertas + rotina (sem a satisfação, D-643).
      </p>
    </MolduraDaPagina>
  );
}
