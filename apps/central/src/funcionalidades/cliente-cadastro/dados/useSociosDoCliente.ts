import { useCallback, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { useLeitura } from '../../comum';
import type { FalhaDosSocios } from '../portas.ts';

export const RECUSA_DOS_SOCIOS = 'Só o consultor responsável, o gestor da região e a diretoria ligam os sócios.';

const TEXTO_DA_FALHA: Readonly<Record<FalhaDosSocios['codigo'], string>> = {
  sem_permissao: RECUSA_DOS_SOCIOS,
  pessoa_fora_do_cliente:
    'Esta pessoa não pode ser sócia: ela precisa estar ativa e ter acesso a uma fazenda do cliente.',
  pessoa_ja_ligada: 'Esta pessoa já está ligada a outro sócio do cliente.',
  sem_conexao: 'Sem sinal: nada foi gravado. Confira a conexão e tente de novo.',
  falha_no_servidor: 'O servidor não respondeu: nada foi gravado. Tente de novo em alguns minutos.',
  indisponivel: 'Ligar sócios ainda não está disponível aqui: nada foi gravado.',
};

export type EnvioDoSocio = { readonly socioId: string; readonly acao: 'ligar' | 'desligar' };

export function useSociosDoCliente(fazendaId: string) {
  const { sociosDoCliente } = useCasosDeUso();
  const leitura = useLeitura(useCallback(() => sociosDoCliente.ler(fazendaId), [sociosDoCliente, fazendaId]));
  const [envio, setEnvio] = useState<EnvioDoSocio | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const { atualizar } = leitura;

  const ligar = (socioId: string, usuarioId: string | null) => {
    setEnvio({ socioId, acao: usuarioId === null ? 'desligar' : 'ligar' });
    setAviso(null);
    void sociosDoCliente.ligar({ socioId, usuarioId }).then((resultado) => {
      setEnvio(null);
      if (!resultado.ok) {
        setAviso(TEXTO_DA_FALHA[resultado.erro.codigo]);
        return;
      }
      atualizar();
    });
  };

  return { leitura, envio, aviso, ligar };
}
