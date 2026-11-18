/**
 * Faixa discreta avisando que os dados salvos sem internet podem ser apagados.
 *
 * Aparece quando o app não está instalado na tela inicial (no iPhone, o Safari
 * apaga dados de sites sem uso por 7 dias) ou quando o navegador não garantiu
 * armazenamento persistente. Fechar esconde só nesta sessão: volta na próxima
 * abertura enquanto a condição continuar.
 */
import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  abrirPromptDeInstalacao,
  avaliarSituacaoArmazenamento,
  obterPromptDeInstalacao,
  ouvirPromptDeInstalacao,
  type EventoPromptInstalacao,
  type SituacaoArmazenamento,
} from '@/lib/instalacaoPwa';
import {
  LIMITE_AVISO_ESPACO,
  lerEstimativa,
  percentualDeEspaco,
} from '@/features/field/lib/statusDoAparelho';

/** Chave do sessionStorage: aviso fechado nesta sessão. */
const CHAVE_AVISO_FECHADO = 'aviso-armazenamento-fechado';

const TEXTOS: Record<Exclude<SituacaoArmazenamento, null>, string> = {
  'ios-instalar':
    'No iPhone, o Safari apaga os dados de sites sem uso por 7 dias. Toque em Compartilhar → Adicionar à Tela de Início.',
  instalar: 'Instale o app na tela inicial para não perder dados salvos sem internet.',
  persistencia:
    'O navegador não garantiu o armazenamento: com pouco espaço no aparelho, dados salvos sem internet podem ser apagados. Envie os registros sempre que tiver sinal.',
};

function lerFechado(): boolean {
  try {
    return sessionStorage.getItem(CHAVE_AVISO_FECHADO) === '1';
  } catch {
    return false;
  }
}

function gravarFechado(): void {
  try {
    sessionStorage.setItem(CHAVE_AVISO_FECHADO, '1');
  } catch {
    /* sessionStorage indisponível: fecha só até recarregar */
  }
}

/** Aviso de pouco espaço: "o aparelho está com X% de espaço ocupado". */
function textoEspaco(pct: number): string {
  return `O aparelho está com ${Math.round(pct * 100)}% do espaço ocupado. Envie os lançamentos pendentes e baixe os dados de novo (tela "Antes de sair para o campo").`;
}

export const AvisoArmazenamento: React.FC = () => {
  const [situacao, setSituacao] = useState<SituacaoArmazenamento>(null);
  const [fechado, setFechado] = useState(lerFechado);
  const [promptInstalacao, setPromptInstalacao] = useState<EventoPromptInstalacao | null>(
    obterPromptDeInstalacao,
  );

  // Fração de espaço usada quando passa do limite (leitura real do navegador).
  const [espacoPct, setEspacoPct] = useState<number | null>(null);

  useEffect(() => {
    if (fechado) return;
    let ativo = true;
    const avaliarEspaco = (pct: number) => {
      if (ativo) setEspacoPct(pct >= LIMITE_AVISO_ESPACO ? pct : null);
    };
    lerEstimativa()
      .then((e) => avaliarEspaco(percentualDeEspaco(e)))
      .catch(() => {});
    // O monitor de cota (CacheEngine) emite este evento a cada 5 minutos com o uso real.
    const aoAvisarCota = (ev: Event) => {
      const pct = (ev as CustomEvent<{ usagePct?: number }>).detail?.usagePct;
      if (typeof pct === 'number') avaliarEspaco(pct);
    };
    window.addEventListener('cache:quota-warning', aoAvisarCota);
    return () => {
      ativo = false;
      window.removeEventListener('cache:quota-warning', aoAvisarCota);
    };
  }, [fechado]);

  useEffect(() => {
    if (fechado) return;
    let ativo = true;
    const reavaliar = () => {
      avaliarSituacaoArmazenamento()
        .then((nova) => {
          if (ativo) setSituacao(nova);
        })
        .catch(() => {});
    };
    reavaliar();
    const pararDeOuvir = ouvirPromptDeInstalacao(setPromptInstalacao);
    // Instalou pelo botão ou pelo menu do navegador: some com o aviso.
    window.addEventListener('appinstalled', reavaliar);
    return () => {
      ativo = false;
      pararDeOuvir();
      window.removeEventListener('appinstalled', reavaliar);
    };
  }, [fechado]);

  if (fechado || (!situacao && espacoPct === null)) return null;

  const fechar = () => {
    gravarFechado();
    setFechado(true);
  };

  const texto = espacoPct !== null ? textoEspaco(espacoPct) : TEXTOS[situacao!];
  const mostrarInstalar = espacoPct === null && situacao === 'instalar' && promptInstalacao !== null;

  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-50 flex items-center gap-2 rounded-none border-b border-border bg-secondary px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-xs text-foreground sm:text-sm"
    >
      <p className="min-w-0 flex-1 leading-snug">{texto}</p>
      {mostrarInstalar && (
        <Button size="sm" className="rounded-none" onClick={() => void abrirPromptDeInstalacao()}>
          Instalar
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon-sm"
        className="rounded-none text-muted-foreground"
        aria-label="Fechar aviso de armazenamento"
        onClick={fechar}
      >
        <X aria-hidden="true" />
      </Button>
    </div>
  );
};

export default AvisoArmazenamento;
