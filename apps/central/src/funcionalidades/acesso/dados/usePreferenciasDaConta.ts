import type { FalhaDasPreferencias } from '@central/aplicacao';
import { comCanalEmTodos, PREFERENCIAS_SEM_ESCOLHA, type PreferenciasDoUsuario } from '@central/dominio';
import { useEffect, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';

export type OrigemDasPreferencias = 'banco' | 'exemplo';

export type EstadoDasPreferencias =
  | { readonly tipo: 'lendo' }
  | { readonly tipo: 'falhou'; readonly texto: string }
  | { readonly tipo: 'pronto'; readonly preferencias: PreferenciasDoUsuario };

export type MensagemDasPreferencias = { readonly tipo: 'feito' | 'falha'; readonly texto: string };

export const PREFERENCIAS_DE_EXEMPLO: PreferenciasDoUsuario = {
  ...PREFERENCIAS_SEM_ESCOLHA,
  canais: comCanalEmTodos({}, 'push', 'liga'),
};

const TEXTO_DA_FALHA: Readonly<Record<FalhaDasPreferencias['codigo'], string>> = {
  sem_conexao: 'Sem sinal: nada foi gravado. Tente de novo quando conectar.',
  falha_no_servidor: 'O servidor não respondeu: nada foi gravado. Tente de novo.',
  sem_sessao: 'A sessão terminou. Entre de novo para guardar as preferências.',
  registro_desatualizado: 'As preferências mudaram em outro aparelho. Abra a tela de novo e repita.',
};

export function textoDaFalhaDasPreferencias(falha: FalhaDasPreferencias): string {
  return TEXTO_DA_FALHA[falha.codigo];
}

function estadoInicial(origem: OrigemDasPreferencias): EstadoDasPreferencias {
  return origem === 'banco' ? { tipo: 'lendo' } : { tipo: 'pronto', preferencias: PREFERENCIAS_DE_EXEMPLO };
}

export function usePreferenciasDaConta(origem: OrigemDasPreferencias, textoDoFeito: string) {
  const { acesso } = useCasosDeUso();
  const [estado, setEstado] = useState<EstadoDasPreferencias>(() => estadoInicial(origem));
  const [mensagem, setMensagem] = useState<MensagemDasPreferencias | null>(null);
  const [salvando, setSalvando] = useState<'sim' | 'nao'>('nao');

  useEffect(() => {
    if (origem !== 'banco') return;
    void acesso.preferencias.ler().then((lido) => {
      setEstado(
        lido.ok
          ? { tipo: 'pronto', preferencias: lido.valor }
          : { tipo: 'falhou', texto: textoDaFalhaDasPreferencias(lido.erro) },
      );
    });
  }, [acesso, origem]);

  const salvar = (novas: Omit<PreferenciasDoUsuario, 'versao'>) => {
    if (estado.tipo !== 'pronto') return;
    if (origem !== 'banco') {
      setMensagem({ tipo: 'feito', texto: 'Exemplo: nada foi gravado.' });
      return;
    }
    setSalvando('sim');
    void acesso.preferencias.salvar({ ...novas, versao: estado.preferencias.versao }).then((salvo) => {
      setSalvando('nao');
      if (!salvo.ok) {
        setMensagem({ tipo: 'falha', texto: textoDaFalhaDasPreferencias(salvo.erro) });
        return;
      }
      setEstado({ tipo: 'pronto', preferencias: { ...novas, versao: salvo.valor } });
      setMensagem({ tipo: 'feito', texto: textoDoFeito });
    });
  };

  return { estado, mensagem, salvando, salvar };
}

export type ServicosDaConta = {
  readonly email: boolean;
  readonly push: boolean;
  readonly whatsapp: boolean;
};

const SERVICOS_DE_EXEMPLO: ServicosDaConta = { email: true, push: false, whatsapp: false };
const NENHUM_SERVICO_CONFIRMADO: ServicosDaConta = { email: false, push: false, whatsapp: false };

export function useServicosDaConta(origem: OrigemDasPreferencias): ServicosDaConta | null {
  const { acesso } = useCasosDeUso();
  const [servicos, setServicos] = useState<ServicosDaConta | null>(origem === 'banco' ? null : SERVICOS_DE_EXEMPLO);
  useEffect(() => {
    if (origem !== 'banco') return;
    void acesso.preferencias.lerServicos().then((lido) => {
      if (!lido.ok) {
        setServicos(NENHUM_SERVICO_CONFIRMADO);
        return;
      }
      setServicos({
        email: lido.valor.servicos.email === true && lido.valor.temEmail,
        push: lido.valor.servicos.push === true,
        whatsapp: lido.valor.servicos.whatsapp === true,
      });
    });
  }, [acesso, origem]);
  return servicos;
}
