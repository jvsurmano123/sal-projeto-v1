import type { DadosDosSaldosDaTelaDeEstoque } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { useIndisponivel } from '../../comum';
import { CorpoDosSaldos } from '../componentes/CorpoDosSaldos.tsx';
import { DialogoDeEstoque, type ModoDoEstoque } from '../componentes/DialogoDeEstoque.tsx';

export const prancheta = 'T-250' as const;

type Aberto = { readonly modo: ModoDoEstoque; readonly insumoId?: string };

function ConteudoDosSaldos(props: {
  readonly conteudo: DadosDosSaldosDaTelaDeEstoque;
  readonly aberto: Aberto | null;
  readonly aoAbrir: (aberto: Aberto | null) => void;
  readonly simular: () => void;
}) {
  const { conteudo, aberto } = props;
  return (
    <>
      <CorpoDosSaldos
        conteudo={conteudo}
        aoNovaBatida={props.simular}
        acoes={{
          aoEntrar: (insumo) => {
            props.aoAbrir({ modo: 'entrada', insumoId: insumo.id });
          },
          aoAjustar: (insumo) => {
            props.aoAbrir({ modo: 'ajuste', insumoId: insumo.id });
          },
          aoVerMais: props.simular,
        }}
      />
      {aberto === null ? null : (
        <DialogoDeEstoque
          modo={aberto.modo}
          insumoInicial={aberto.insumoId}
          insumos={conteudo.insumos}
          aoFechar={() => {
            props.aoAbrir(null);
          }}
          aoConfirmar={() => {
            props.simular();
            props.aoAbrir(null);
          }}
        />
      )}
    </>
  );
}

export function TelaSaldos() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.estoque.saldos);
  const [aberto, setAberto] = useState<Aberto | null>(null);
  const { aviso, tentar: simular } = useIndisponivel(
    'A nova batida, a entrada de estoque e o novo insumo ainda não gravam no banco. Nada é simulado.',
  );
  const { estado } = leitura;
  return (
    <PaginaDaAba
      titulo="Saldos de estoque"
      descricao={
        <>
          Use “Entrada de estoque” ao receber insumo e “Ajustar saldo” depois de um inventário.
          {estado.tipo === 'pronta' ? ` Atualizado há ${String(estado.conteudo.atualizadoHaMin)} min.` : null}
        </>
      }
      leitura={leitura}
      acoes={
        <>
          <Botao variante="secundario" onClick={simular}>
            + Novo insumo
          </Botao>
          <Botao
            variante="secundario"
            onClick={() => {
              setAberto({ modo: 'ajuste' });
            }}
          >
            Ajustar saldo
          </Botao>
          <Botao
            onClick={() => {
              setAberto({ modo: 'entrada' });
            }}
          >
            Entrada de estoque
          </Botao>
        </>
      }
    >
      {(conteudo) => (
        <>
          <ConteudoDosSaldos conteudo={conteudo} aberto={aberto} aoAbrir={setAberto} simular={simular} />
          {aviso}
        </>
      )}
    </PaginaDaAba>
  );
}
