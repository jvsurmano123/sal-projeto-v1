import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { CorpoDosSaldos } from '../componentes/CorpoDosSaldos.tsx';
import { DialogoDeEstoque, type ModoDoEstoque } from '../componentes/DialogoDeEstoque.tsx';

export const prancheta = 'T-250' as const;

export function TelaSaldos() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.estoque.saldos);
  const [aberto, setAberto] = useState<ModoDoEstoque | null>(null);
  const { aviso, simular } = useSimulacaoDeGravacao();
  const { estado } = leitura;
  return (
    <PaginaDaAba
      sobretitulo="T-250"
      titulo="Saldos de estoque"
      descricao={estado.tipo === 'pronta' ? `Atualizado há ${String(estado.dados.atualizadoHaMin)} min` : undefined}
      leitura={leitura}
      acoes={
        <>
          <Botao
            variante="secundario"
            onClick={() => {
              setAberto('ajuste');
            }}
          >
            Ajustar saldo
          </Botao>
          <Botao
            onClick={() => {
              setAberto('entrada');
            }}
          >
            Entrada de estoque
          </Botao>
        </>
      }
    >
      {(conteudo) => (
        <>
          <CorpoDosSaldos conteudo={conteudo} />
          {aberto === null ? null : (
            <DialogoDeEstoque
              modo={aberto}
              insumos={conteudo.insumos}
              aoFechar={() => {
                setAberto(null);
              }}
              aoConfirmar={() => {
                simular();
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
