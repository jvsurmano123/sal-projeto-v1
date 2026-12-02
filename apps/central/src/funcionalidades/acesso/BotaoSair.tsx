import { Botao } from '@central/ui';
import { useSairDaCentral } from './dados/useSairDaCentral';

export function BotaoSair() {
  const { situacao, sair } = useSairDaCentral();
  return (
    <Botao variante="secundario" carregando={situacao === 'saindo'} textoCarregando="Saindo…" onClick={sair}>
      Sair
    </Botao>
  );
}
