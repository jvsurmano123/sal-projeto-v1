import { TAMANHO_MAXIMO_DA_RESPOSTA_DO_CHAMADO } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState, type SyntheticEvent } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDoEnvio, TextoLongo, useEnvio } from '../../comum';

const LIMITE = TAMANHO_MAXIMO_DA_RESPOSTA_DO_CHAMADO.toLocaleString('pt-BR');

export function erroDaResposta(texto: string): string | undefined {
  const limpo = texto.trim();
  if (limpo === '') return 'Escreva a resposta antes de enviar.';
  if (limpo.length > TAMANHO_MAXIMO_DA_RESPOSTA_DO_CHAMADO) {
    return `A resposta passou de ${LIMITE} caracteres. Encurte o texto.`;
  }
  return undefined;
}

export function RespostaDoChamado(props: { readonly chamadoId: string; readonly aoResponder: () => void }) {
  const { suporte } = useCasosDeUso();
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState<string | undefined>(undefined);
  const { situacao, enviar } = useEnvio(props.aoResponder);
  const enviando = situacao.tipo === 'enviando';

  const aoEnviar = (evento: SyntheticEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const problema = erroDaResposta(texto);
    setErro(problema);
    if (problema !== undefined) return;
    enviar(
      (pedido) =>
        suporte.responderChamado({ chave: pedido.chave, chamadoId: pedido.id, resposta: pedido.comando.resposta }),
      { id: props.chamadoId, comando: { resposta: texto.trim() } },
    );
  };

  return (
    <form noValidate onSubmit={aoEnviar} className="flex flex-col gap-3">
      <TextoLongo
        rotulo="Resposta para quem reportou (obrigatória)"
        valor={texto}
        linhas={5}
        erro={erro}
        aoMudar={(valor) => {
          setTexto(valor);
          if (erro !== undefined) setErro(erroDaResposta(valor));
        }}
      />
      <p className="text-xs text-muted-foreground tabular-nums">
        {`${texto.trim().length.toLocaleString('pt-BR')} de ${LIMITE} caracteres. Quem reportou recebe um aviso com a resposta.`}
      </p>
      <AvisoDoEnvio situacao={situacao} />
      <div className="flex justify-end">
        <Botao type="submit" carregando={enviando} textoCarregando="Enviando…">
          Enviar resposta
        </Botao>
      </div>
    </form>
  );
}
