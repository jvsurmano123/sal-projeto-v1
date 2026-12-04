import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { DialogoComMotivo } from '../componentes/DialogoSimples.tsx';
import { useAcaoDoCliente } from '../dados/useAcaoDoCliente.ts';
import { ListaDeAcoes } from '../componentes/ListaDeAcoes.tsx';

export const prancheta = 'T-261' as const;

export function TelaAcoes() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rotina.acoes);
  const [abrindo, setAbrindo] = useState<'sim' | 'nao'>('nao');
  const acao = useAcaoDoCliente(leitura.fazendaId);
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
            acoes={conteudo.acoes}
            aoConcluir={(escolhida) => {
              void acao.concluir(escolhida.id).then((gravou) => {
                if (gravou) leitura.tentarDeNovo();
              });
            }}
          />
          <p className="text-sm leading-5 text-muted-foreground">{conteudo.concluidasNoAno} concluídas este ano</p>
          {acao.erro === null ? null : (
            <p role="alert" className="text-sm leading-5 text-destructive">
              {acao.erro}
            </p>
          )}
          {abrindo === 'sim' ? (
            <DialogoComMotivo
              titulo="Nova ação"
              rotuloDoCampo="O que precisa ser feito"
              textoDoBotao="Criar ação"
              exigeMotivo="sim"
              mensagemDaFalta="Descreva a ação"
              aoFechar={fechar}
              aoConfirmar={(titulo) => {
                void acao.criar(titulo).then((gravou) => {
                  if (gravou) leitura.tentarDeNovo();
                  fechar();
                });
              }}
            />
          ) : null}
        </>
      )}
    </PaginaDaAba>
  );
}
