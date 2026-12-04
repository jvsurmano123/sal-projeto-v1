import type { ErroNoEnvio, ItemDaFila } from '@central/aplicacao';
import { cn } from '@central/ui';
import { CircleCheck } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { FatoDoCampo } from '@central/dominio';
import { NumeroDoCampo } from '../../componentes/NumeroDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { useCasosDoCampo } from '../../dados/ProvedorDoCampo.tsx';
import { ERROS } from '../../componentes/CartaoDaPendencia.tsx';
import { lerInteiro, lerNumero } from '../../modulos/rebanho/apoioDoRebanho.ts';

const FOCO = 'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';

export function MotivoDaRecusa({ erro }: { readonly erro: ErroNoEnvio | null }) {
  const motivo = erro === null ? 'o servidor não aceitou.' : (ERROS[erro.codigo] ?? erro.codigo);
  return (
    <p className="border-l-3 border-status-danger bg-status-danger-soft p-3 text-base leading-5.5">
      <strong>Motivo:</strong> {motivo}
    </p>
  );
}

export function useSalvarCorrecao(item: ItemDaFila) {
  const { perfil, fazendaId, online, sincronizar } = useFazendaNoCampo();
  const { corrigirNoCampo } = useCasosDoCampo();
  const navegar = useNavigate();
  const [recusa, setRecusa] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const salvar = async (fato: FatoDoCampo) => {
    setRecusa(null);
    setSalvando(true);
    const resultado = await corrigirNoCampo({
      usuario: perfil.usuario,
      fazendaId,
      id: item.lancamento.id,
      fato,
    });
    setSalvando(false);
    if (!resultado.ok) {
      setRecusa(ERROS[resultado.erro.codigo] ?? `Não deu para salvar (${resultado.erro.codigo}).`);
      return;
    }
    if (online) void sincronizar();
    void navegar(`/campo/${fazendaId}/pendencias`);
  };
  return { salvar, recusa, salvando };
}

export function BotaoSalvar({
  aoSalvar,
  estado,
}: {
  readonly aoSalvar: () => void;
  readonly estado: 'salvando' | 'pronto';
}) {
  return (
    <button
      type="button"
      disabled={estado === 'salvando'}
      onClick={aoSalvar}
      className={cn(
        'flex h-18 items-center justify-center gap-2.5 bg-primary text-xl font-semibold text-primary-foreground active:bg-success disabled:opacity-60',
        FOCO,
      )}
    >
      <CircleCheck aria-hidden="true" size={24} />
      Salvar correção
    </button>
  );
}

export function Recusa({ texto }: { readonly texto: string | null }) {
  if (texto === null) return null;
  return (
    <p role="alert" className="text-base leading-5.5 font-medium text-destructive">
      {texto}
    </p>
  );
}

export function CampoDeTexto({
  rotulo,
  valor,
  aoMudar,
  placeholder,
}: {
  readonly rotulo: string;
  readonly valor: string;
  readonly aoMudar: (texto: string) => void;
  readonly placeholder?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-base leading-5 font-semibold">{rotulo}</span>
      <textarea
        rows={2}
        value={valor}
        placeholder={placeholder}
        onChange={({ target }) => {
          aoMudar(target.value);
        }}
        className="min-h-14 resize-none border-2 border-input bg-card px-3.5 py-3 text-base leading-5 placeholder:text-muted-foreground focus-visible:border-foreground focus-visible:outline-none"
      />
    </label>
  );
}

export function CampoDeNumero({
  rotulo,
  unidade,
  valor,
  aoMudar,
  modo = 'decimal',
}: {
  readonly rotulo: string;
  readonly unidade: string;
  readonly valor: string;
  readonly aoMudar: (texto: string) => void;
  readonly modo?: 'inteiro' | 'decimal';
}) {
  return (
    <NumeroDoCampo
      rotulo={rotulo}
      unidade={unidade}
      inputMode={modo === 'inteiro' ? 'numeric' : 'decimal'}
      valor={valor}
      aoMudar={aoMudar}
    />
  );
}

export { lerInteiro, lerNumero };
