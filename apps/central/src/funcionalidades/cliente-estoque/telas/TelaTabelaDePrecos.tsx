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
  const podeVer = estado.tipo !== 'pronta' || estado.conteudo.podeVerReais === 'sim';
  return (
    <PaginaDaAba
      titulo="Tabela de preços do cliente"
      descricao="Preço que esta fazenda paga por insumo. Alimenta o custo das batidas, o fechamento e a projeção."
      leitura={leitura}
      acoes={
        podeVer ? (
          <>
            <Botao variante="secundario" onClick={simular}>
              Copiar da tabela Máxima
            </Botao>
            <Botao
              onClick={() => {
                setNovo('sim');
              }}
            >
              + Novo preço
            </Botao>
          </>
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
