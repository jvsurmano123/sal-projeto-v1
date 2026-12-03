import type { InsumoDaProjecaoDaTelaDeEstoque } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { GavetaDoCalculo } from '../componentes/GavetaDoCalculo.tsx';
import { TabelaDaProjecao } from '../componentes/TabelaDaProjecao.tsx';

export const prancheta = 'T-251' as const;

export function TelaProjecao() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.estoque.projecaoDeInsumos);
  const [aberto, setAberto] = useState<InsumoDaProjecaoDaTelaDeEstoque | null>(null);
  const { aviso, simular } = useSimulacaoDeGravacao();
  return (
    <PaginaDaAba
      sobretitulo="T-251"
      titulo="Projeção de insumos"
      descricao={
        leitura.estado.tipo === 'pronta'
          ? `Base: ${leitura.estado.dados.pan} · prazo do fornecedor ${String(leitura.estado.dados.prazoDoFornecedorDias)} dias`
          : undefined
      }
      leitura={leitura}
      acoes={<Botao onClick={simular}>Gerar lista de compras</Botao>}
    >
      {(conteudo) => (
        <>
          <Cartao tom="estimado" titulo="Necessidade estimada">
            <p className="text-sm leading-5 text-foreground">
              Os kg por mês são uma estimativa (≈) calculada do {conteudo.pan}. A data de compra já considera o prazo de{' '}
              {String(conteudo.prazoDoFornecedorDias)} dias do fornecedor.
            </p>
          </Cartao>
          <TabelaDaProjecao conteudo={conteudo} aoVerCalculo={setAberto} />
          {aberto === null ? null : (
            <GavetaDoCalculo
              insumo={aberto}
              aoFechar={() => {
                setAberto(null);
              }}
            />
          )}
          {aviso}
        </>
      )}
    </PaginaDaAba>
  );
}
