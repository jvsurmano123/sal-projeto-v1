import { useEffect, useState } from 'react';
import type { AvisoNoAparelho, FalhaDoAvisoNoAparelho, SituacaoDoAvisoNoAparelho } from '../portas.ts';
import type { OrigemDasPreferencias } from './usePreferenciasDaConta.ts';

export type EstadoDoAvisoNoAparelho = SituacaoDoAvisoNoAparelho | 'lendo';

const TEXTO_DA_FALHA: Readonly<Record<FalhaDoAvisoNoAparelho['codigo'], string>> = {
  negado: 'Os avisos não foram permitidos neste aparelho. Eles seguem chegando por e-mail.',
  sem_conexao: 'Sem sinal: nada mudou neste aparelho. Tente de novo quando conectar.',
  falha_no_servidor: 'O servidor não respondeu: nada mudou neste aparelho. Tente de novo.',
  falha_no_aparelho: 'Este aparelho não conseguiu se inscrever para os avisos. Feche e abra a Central e tente de novo.',
};

export function textoDaFalhaDoAvisoNoAparelho(falha: FalhaDoAvisoNoAparelho): string {
  return TEXTO_DA_FALHA[falha.codigo];
}

export function useAvisoNoAparelho(aviso: AvisoNoAparelho, origem: OrigemDasPreferencias) {
  const [estado, setEstado] = useState<EstadoDoAvisoNoAparelho>(origem === 'banco' ? 'lendo' : 'desligado');
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [mudando, setMudando] = useState<'sim' | 'nao'>('nao');

  useEffect(() => {
    if (origem !== 'banco') return;
    let ativo = true;
    void aviso.ler().then((situacao) => {
      if (ativo) setEstado(situacao);
    });
    return () => {
      ativo = false;
    };
  }, [aviso, origem]);

  const mudar = (acao: 'ligar' | 'desligar') => {
    if (origem !== 'banco') {
      setMensagem('Exemplo: nada mudou neste aparelho.');
      return;
    }
    setMudando('sim');
    setMensagem(null);
    void aviso[acao]().then(async (resultado) => {
      if (resultado.ok) {
        setEstado(resultado.valor);
      } else {
        setMensagem(textoDaFalhaDoAvisoNoAparelho(resultado.erro));
        setEstado(await aviso.ler());
      }
      setMudando('nao');
    });
  };

  return {
    estado,
    mensagem,
    mudando,
    ligar: () => {
      mudar('ligar');
    },
    desligar: () => {
      mudar('desligar');
    },
  };
}
