import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { CorpoDosPrecos } from '../componentes/CorpoDosPrecos.tsx';

export const prancheta = 'T-252' as const;

export function TelaTabelaDePrecos() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.estoque.tabelaDePrecos);
  const [novo, setNovo] = useState<'sim' | 'nao'>('nao');
  const { aviso, simular } = useSimulacaoDeGravacao();
  const { estado } = leitura;
  const podeVer = estado.tipo !== 'pronta' || estado.dados.podeVerReais === 'sim';
  return (
    <PaginaDaAba
      sobretitulo="T-252"
      titulo="Tabela de preços do cliente"
      descricao="Preços que o cliente paga. Visíveis para dono, gerente e consultor."
      leitura={leitura}
      acoes={
        podeVer ? (
          <Botao
            onClick={() => {
              setNovo('sim');
            }}
          >
            Novo preço
          </Botao>
        ) : undefined
      }
    >
      {(conteudo) => (
        <>
          <CorpoDosPrecos
            conteudo={conteudo}
            criando={novo}
            aoFecharNovo={() => {
              setNovo('nao');
            }}
            aoSalvar={() => {
              simular();
              setNovo('nao');
            }}
          />
          {aviso}
        </>
      )}
    </PaginaDaAba>
  );
}
