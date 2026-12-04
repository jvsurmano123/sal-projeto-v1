import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { useSalvarPrecos } from '../dados/useSalvarPrecos.ts';
import { CorpoDosPrecos } from '../componentes/CorpoDosPrecos.tsx';

export const prancheta = 'T-252' as const;

export function TelaTabelaDePrecos() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.estoque.tabelaDePrecos);
  const [novo, setNovo] = useState<'sim' | 'nao'>('nao');
  const gravacao = useSalvarPrecos(leitura.fazendaId, leitura.tentarDeNovo);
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
            aoSalvar={(preco) => {
              gravacao.salvar(conteudo.precos, preco);
              setNovo('nao');
            }}
          />
          {gravacao.erro === null ? null : (
            <p role="alert" className="text-sm leading-5 text-destructive">
              {gravacao.erro}
            </p>
          )}
        </>
      )}
    </PaginaDaAba>
  );
}
