import type { FotoNoAparelho } from '@central/aplicacao';
import { CloudUpload, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { useCasosDoCampo } from '../dados/ProvedorDoCampo.tsx';
import { useFotosAguardando } from '../dados/useFotosDoCampo.ts';
import { ANEL_DE_FOCO } from '../modulos/rotina/compartilhado/classes.ts';
import { esperaOLancamento } from './estadoDaFaixa.ts';

function EnviarFotos() {
  const { fazendaId, perfil } = useFazendaNoCampo();
  const { enviarFotosDoCampo } = useCasosDoCampo();
  const [enviando, setEnviando] = useState(false);
  const enviarAgora = async () => {
    setEnviando(true);
    await enviarFotosDoCampo({ fazendaId, usuarioId: perfil.usuarioId }).catch(() => undefined);
    setEnviando(false);
  };
  return (
    <button
      type="button"
      disabled={enviando}
      onClick={() => {
        void enviarAgora();
      }}
      className={`min-h-12 shrink-0 border-2 border-input bg-card px-3 text-base leading-5 font-semibold text-foreground active:bg-secondary disabled:opacity-60 ${ANEL_DE_FOCO}`}
    >
      {enviando ? 'Enviando…' : 'Enviar agora'}
    </button>
  );
}

type PropsDeComoSobem = { readonly fotos: ReadonlyArray<FotoNoAparelho>; readonly rede: 'wifi' | 'sem_wifi' };

function ComoSobem({ fotos, rede }: PropsDeComoSobem) {
  if (rede === 'sem_wifi') return <span className="shrink-0 text-base leading-5">só no Wi-Fi</span>;
  if (fotos.every(esperaOLancamento))
    return (
      <span className="text-base leading-5">
        {fotos.length === 1 ? 'Sobe depois do lançamento' : 'Sobem depois do lançamento'}
      </span>
    );
  return <EnviarFotos />;
}

export function FilaDeFotos() {
  const { online } = useFazendaNoCampo();
  const { conexao } = useCasosDoCampo();
  const fotos = useFotosAguardando();
  if (fotos.length === 0) return null;
  const emWifi = online && conexao.estaEmWifi();
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-12 items-center gap-2 border-l-2 border-status-offline bg-status-offline-soft px-3 py-2 text-status-offline"
    >
      {emWifi ? (
        <CloudUpload aria-hidden="true" size={20} strokeWidth={2} className="shrink-0" />
      ) : (
        <WifiOff aria-hidden="true" size={20} strokeWidth={2} className="shrink-0" />
      )}
      <span className="grow text-base leading-5 font-semibold">
        {String(fotos.length)} {fotos.length === 1 ? 'foto aguardando' : 'fotos aguardando'}
      </span>
      <ComoSobem fotos={fotos} rede={emWifi ? 'wifi' : 'sem_wifi'} />
    </div>
  );
}
