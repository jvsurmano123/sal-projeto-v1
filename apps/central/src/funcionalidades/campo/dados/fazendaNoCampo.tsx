import type { CampoNoAparelho, ErroDeLancarNoCampo, LancadoNoAparelho, PerfilDoCampo } from '@central/aplicacao';
import {
  modulosDoCampo,
  retirosDoUsuario,
  type FatoDoCampo,
  type ModuloDoCampo,
  type Resultado,
} from '@central/dominio';
import { createContext, use, useCallback, useMemo, useState, type ReactNode } from 'react';
import { useCasosDoCampo } from './ProvedorDoCampo.tsx';
import type { EstadoDoEnvio } from './estadoDoEnvio.ts';

export type FazendaNoCampo = {
  readonly perfil: PerfilDoCampo;
  readonly fazendaId: string;
  readonly nomeDaFazenda: string;
  readonly campo: CampoNoAparelho;
  readonly online: boolean;
  readonly semSinalDesde: number | null;
  readonly envio: EstadoDoEnvio;
  readonly sincronizar: () => Promise<void>;
  readonly modulos: ReadonlyArray<ModuloDoCampo>;
  readonly retiros: ReadonlyArray<string>;
  readonly retiroId: string | null;
  readonly escolherRetiro: (retiroId: string) => void;
  readonly diaDoLancamento: string;
  readonly modoCorrecao: string | null;
  readonly ligarModoCorrecao: (dia: string | null) => void;
  readonly escolherDia: (dia: string | null) => void;
  readonly lancar: (
    fato: FatoDoCampo,
    idReservado?: string,
  ) => Promise<Resultado<LancadoNoAparelho, ErroDeLancarNoCampo>>;
};

const Contexto = createContext<FazendaNoCampo | null>(null);

const CHAVE_DO_RETIRO = 'central:campo:retiro';

function retiroGuardado(fazendaId: string): string | null {
  try {
    return window.localStorage.getItem(`${CHAVE_DO_RETIRO}:${fazendaId}`);
  } catch {
    return null;
  }
}

function guardarRetiro(fazendaId: string, retiroId: string): void {
  try {
    window.localStorage.setItem(`${CHAVE_DO_RETIRO}:${fazendaId}`, retiroId);
  } catch {
    return;
  }
}

type PropsDoProvedor = {
  readonly perfil: PerfilDoCampo;
  readonly fazendaId: string;
  readonly campo: CampoNoAparelho;
  readonly online: boolean;
  readonly semSinalDesde: number | null;
  readonly envio: EstadoDoEnvio;
  readonly sincronizar: () => Promise<void>;
  readonly children: ReactNode;
};

export function ProvedorDaFazendaNoCampo({
  perfil,
  fazendaId,
  campo,
  online,
  semSinalDesde,
  envio,
  sincronizar,
  children,
}: PropsDoProvedor) {
  const { lancarNoCampo } = useCasosDoCampo();
  const retiros = useMemo(
    () => retirosDoUsuario(perfil.usuario, fazendaId, campo.foto.retiros),
    [perfil.usuario, fazendaId, campo.foto.retiros],
  );
  const modulos = useMemo(
    () => modulosDoCampo(perfil.usuario, fazendaId, campo.foto.retiros),
    [perfil.usuario, fazendaId, campo.foto.retiros],
  );
  const [escolhido, setEscolhido] = useState<string | null>(() => retiroGuardado(fazendaId));
  const retiroId =
    escolhido !== null && retiros.includes(escolhido) ? escolhido : retiros.length === 1 ? (retiros[0] ?? null) : null;
  const [modoCorrecao, ligarModoCorrecao] = useState<string | null>(null);
  const [diaEscolhido, escolherDia] = useState<string | null>(null);
  const diaDoLancamento = modoCorrecao ?? diaEscolhido ?? campo.hoje;

  const lancar = useCallback(
    async (fato: FatoDoCampo, idReservado?: string) => {
      const autor = { usuario: perfil.usuario, autorNome: perfil.nome ?? null };
      const reserva = idReservado === undefined ? {} : { idReservado };
      const resultado = await lancarNoCampo({ ...autor, ...reserva, fazendaId, diaFato: diaDoLancamento, fato });
      if (resultado.ok && online) void sincronizar();
      return resultado;
    },
    [lancarNoCampo, perfil.usuario, perfil.nome, fazendaId, diaDoLancamento, online, sincronizar],
  );

  const valor: FazendaNoCampo = {
    perfil,
    fazendaId,
    nomeDaFazenda: campo.foto.nome,
    campo,
    online,
    semSinalDesde,
    envio,
    sincronizar,
    modulos,
    retiros,
    retiroId,
    escolherRetiro: (id) => {
      guardarRetiro(fazendaId, id);
      setEscolhido(id);
    },
    diaDoLancamento,
    modoCorrecao,
    ligarModoCorrecao,
    escolherDia,
    lancar,
  };
  return <Contexto value={valor}>{children}</Contexto>;
}

export function useFazendaNoCampo(): FazendaNoCampo {
  const valor = use(Contexto);
  if (valor === null) throw new Error('useFazendaNoCampo precisa estar dentro do ProvedorDaFazendaNoCampo.');
  return valor;
}
