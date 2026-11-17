/**
 * Baixa o JSON de `exportarPendencias()` como arquivo
 * `pendencias-AAAA-MM-DD.json` (data local do aparelho).
 */
import { exportarPendencias } from '@/lib/outbox';

export function nomeArquivoPendencias(agora: Date = new Date()): string {
  const aaaa = agora.getFullYear();
  const mm = String(agora.getMonth() + 1).padStart(2, '0');
  const dd = String(agora.getDate()).padStart(2, '0');
  return `pendencias-${aaaa}-${mm}-${dd}.json`;
}

/** Gera o JSON e dispara o download. Devolve o nome do arquivo. */
export async function baixarPendencias(): Promise<string> {
  const json = await exportarPendencias();
  const nome = nomeArquivoPendencias();
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = nome;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    // Dá tempo para o navegador começar o download antes de liberar a URL.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return nome;
}
