import { podeAbrirArea, type AreaDaMaxima, type PapelNaEquipeMaxima } from '@central/dominio';
import type { ReactNode } from 'react';
import { Navigate, Outlet } from 'react-router';
import { usePapeisDaSessao } from '../../acesso';
import { CAMINHO_DA_FAZENDA, CAMINHOS_DA_MAXIMA } from '../caminhos.ts';
import { TelaSemPermissao } from '../componentes/Pagina.tsx';

const RECUSA: Record<AreaDaMaxima, { readonly titulo: string; readonly texto: string }> = {
  rotina: { titulo: 'Esta área é da equipe Máxima', texto: 'Volte ao início para ver a sua fazenda.' },
  gestao: {
    titulo: 'Esta área é do gestor e da diretoria',
    texto: 'O consultor não vê os números da equipe, os contratos com valor nem a satisfação dos clientes.',
  },
  diretoria: {
    titulo: 'Esta área é só da diretoria',
    texto: 'A margem por cliente e o custo de IA não aparecem para o gestor nem para o consultor.',
  },
  padroes: {
    titulo: 'Os Padrões Máxima são da diretoria técnica',
    texto: 'Só a diretoria técnica mantém os padrões. Se um padrão precisar mudar, fale com ela.',
  },
  suporte: {
    titulo: 'A fila do suporte é de quem tem o papel suporte',
    texto:
      'Os chamados do "Reportar problema" só abrem para quem responde o suporte. Se precisar, peça o papel à diretoria.',
  },
};

function soDoSuporte(papeis: ReadonlyArray<PapelNaEquipeMaxima>): boolean {
  return !podeAbrirArea(papeis, 'rotina') && podeAbrirArea(papeis, 'suporte');
}

export function PortaoDaArea({ area, children }: { readonly area: AreaDaMaxima; readonly children?: ReactNode }) {
  const papeis = usePapeisDaSessao();
  if (papeis.length === 0) return <Navigate replace to={CAMINHO_DA_FAZENDA} />;
  if (area === 'rotina' && soDoSuporte(papeis)) return <Navigate replace to={CAMINHOS_DA_MAXIMA.suporte} />;
  if (!podeAbrirArea(papeis, area)) {
    return <TelaSemPermissao titulo={RECUSA[area].titulo}>{RECUSA[area].texto}</TelaSemPermissao>;
  }
  return children ?? <Outlet />;
}

export function PortaoDaCascaDaMaxima({ children }: { readonly children: ReactNode }) {
  const papeis = usePapeisDaSessao();
  return soDoSuporte(papeis) ? children : <PortaoDaArea area="rotina">{children}</PortaoDaArea>;
}
