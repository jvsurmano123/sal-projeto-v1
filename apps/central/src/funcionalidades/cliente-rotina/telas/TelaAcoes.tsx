import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { DialogoComMotivo } from '../componentes/DialogoSimples.tsx';
import { ListaDeAcoes } from '../componentes/ListaDeAcoes.tsx';

export const prancheta = 'T-261' as const;

export function TelaAcoes() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rotina.acoes);
  const [feitas, setFeitas] = useState<readonly string[]>([]);
  const [abrindo, setAbrindo] = useState<'sim' | 'nao'>('nao');
  const { aviso, simular } = useSimulacaoDeGravacao();
  const fechar = () => {
    setAbrindo('nao');
  };
  return (
    <PaginaDaAba
      sobretitulo="T-261"
      titulo="Ações do cliente"
      leitura={leitura}
      acoes={
        <Botao
          onClick={() => {
            setAbrindo('sim');
          }}
        >
          + Nova ação
        </Botao>
      }
    >
      {(conteudo) => (
        <>
          <ListaDeAcoes
            acoes={conteudo.acoes.filter((acao) => !feitas.includes(acao.id))}
            aoConcluir={(acao) => {
              setFeitas([...feitas, acao.id]);
              simular();
            }}
          />
          <p className="text-sm leading-5 text-muted-foreground">
            {conteudo.concluidasNoAno + feitas.length} concluídas este ano
          </p>
          {abrindo === 'sim' ? (
            <DialogoComMotivo
              titulo="Nova ação"
              rotuloDoCampo="O que precisa ser feito"
              textoDoBotao="Criar ação"
              exigeMotivo="sim"
              mensagemDaFalta="Descreva a ação"
              aoFechar={fechar}
              aoConfirmar={() => {
                simular();
                fechar();
              }}
            />
          ) : null}
          {aviso}
        </>
      )}
    </PaginaDaAba>
  );
}
