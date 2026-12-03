import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao } from '../../comum';
import { FormularioDaSenhaNova } from '../telas/TelaRecuperarSenha';

type Saida = 'parada' | 'saindo' | 'feita' | 'falhou';

const TEXTO_DA_SAIDA: Readonly<Record<Saida, string>> = {
  parada: '',
  saindo: '',
  feita: 'Pronto: os outros aparelhos vão pedir para entrar de novo. Este continua aberto.',
  falhou: 'Não deu para sair dos outros aparelhos. Confira a conexão e tente de novo.',
};

export function SegurancaDaConta() {
  const { acesso } = useCasosDeUso();
  const [saida, setSaida] = useState<Saida>('parada');
  return (
    <Cartao titulo="Senha e aparelhos">
      <FormularioDaSenhaNova />
      <p className="text-sm text-muted-foreground">
        Esqueceu o celular aberto em outro lugar? Encerre as outras sessões. O que está guardado no aparelho não é
        apagado.
      </p>
      <div>
        <Botao
          variante="secundario"
          carregando={saida === 'saindo'}
          textoCarregando="Saindo…"
          onClick={() => {
            setSaida('saindo');
            void acesso.conta.sairDosOutrosAparelhos().then((feito) => {
              setSaida(feito.ok ? 'feita' : 'falhou');
            });
          }}
        >
          Sair dos outros aparelhos
        </Botao>
      </div>
      <p role="status" className="text-sm empty:hidden">
        {TEXTO_DA_SAIDA[saida]}
      </p>
    </Cartao>
  );
}
