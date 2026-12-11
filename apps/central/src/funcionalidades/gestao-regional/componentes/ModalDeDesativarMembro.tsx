import { Botao } from '@central/ui';
import { AvisoDoEnvio, Gaveta, type SituacaoDoEnvio } from '../../comum';
import type { PessoaDaEquipeMaxima } from '../tipos.ts';
import { impactoDaDesativacaoNaEquipeMaxima } from './acoesDaEquipeMaxima.ts';

export function ModalDeDesativarMembro(props: {
  readonly pessoa: PessoaDaEquipeMaxima;
  readonly situacao: SituacaoDoEnvio;
  readonly aoConfirmar: () => void;
  readonly aoFechar: () => void;
}) {
  const { pessoa } = props;
  return (
    <Gaveta
      titulo={`Desativar ${pessoa.nome}?`}
      forma="modal"
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao variante="perigo" carregando={props.situacao.tipo === 'enviando'} onClick={props.aoConfirmar}>
            Desativar agora
          </Botao>
        </>
      }
    >
      <p className="text-sm leading-5 font-semibold">{impactoDaDesativacaoNaEquipeMaxima(pessoa)}</p>
      {pessoa.clientes === 0 ? null : (
        <p className="text-sm leading-5 text-muted-foreground">
          Até serem redistribuídos, os clientes aparecem como "Sem consultor" na carteira da região.
        </p>
      )}
      <p className="text-sm leading-5 text-muted-foreground">
        Reativar devolve o acesso, mas sem clientes: a carteira é redistribuída à parte.
      </p>
      <AvisoDoEnvio situacao={props.situacao} />
    </Gaveta>
  );
}
