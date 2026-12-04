import type { Resultado } from '@central/dominio';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { lerAmbienteDoBuild } from '../../../app/ambiente';
import { clienteSupabaseCompartilhado } from '../../../plataforma/supabase/clienteSupabase';
import { relogioDoAparelho } from '../../../plataforma/relogio';
import { criarComandosDaAcao } from '../../../plataforma/supabase/nucleo/acoesDoCliente';

const MENSAGENS: Readonly<Record<string, string>> = {
  sem_permissao: 'Seu perfil não cria nem conclui ações nesta fazenda.',
  sem_vinculo_com_a_fazenda: 'Sua conta não tem vínculo com esta fazenda.',
  sem_conexao: 'Sem conexão com a Central. Tente de novo quando o sinal voltar.',
  falha_no_servidor: 'A Central não respondeu. Tente de novo.',
  acao_fora_do_perfil: 'Seu perfil não conclui esta ação.',
};

function clienteDaCentral() {
  return clienteSupabaseCompartilhado(lerAmbienteDoBuild().supabase);
}

function daquiA(dias: number): string {
  return new Intl.DateTimeFormat('en-CA').format(new Date(relogioDoAparelho.agora() + dias * 86_400_000));
}

export function useAcaoDoCliente(fazendaId: string) {
  const { lerUsuarioNaFazenda } = useCasosDeUso();
  const [erro, setErro] = useState<string | null>(null);
  const [gravando, setGravando] = useState(false);

  async function comando(
    executar: (comandos: ReturnType<typeof criarComandosDaAcao>) => Promise<Resultado<unknown, { codigo: string }>>,
  ) {
    setErro(null);
    setGravando(true);
    const usuario = await lerUsuarioNaFazenda(fazendaId);
    if (!usuario.ok) {
      setGravando(false);
      setErro(MENSAGENS[usuario.erro.codigo] ?? 'Não foi possível confirmar seu acesso.');
      return false;
    }
    const resultado = await executar(criarComandosDaAcao(clienteDaCentral(), fazendaId, usuario.valor.id));
    setGravando(false);
    if (!resultado.ok) {
      setErro(MENSAGENS[resultado.erro.codigo] ?? 'A ação não foi gravada.');
      return false;
    }
    return true;
  }

  return {
    erro,
    gravando,
    criar: (titulo: string) =>
      comando((comandos) =>
        comandos.criar({ titulo, detalhe: 'Ação criada na página do cliente', prazo: daquiA(7) }),
      ),
    concluir: (acaoId: string) => comando((comandos) => comandos.concluir(acaoId)),
  };
}
