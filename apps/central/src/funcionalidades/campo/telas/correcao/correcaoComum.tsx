import type { ErroNoEnvio, ItemDaFila } from '@central/aplicacao';
import { cn } from '@central/ui';
import { CircleCheck } from 'lucide-react';
import { useId, useState } from 'react';
import { useNavigate } from 'react-router';
import type { FatoDoCampo } from '@central/dominio';
import { NumeroDoCampo } from '../../componentes/NumeroDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { useCasosDoCampo } from '../../dados/ProvedorDoCampo.tsx';
import {
  motivoDeNaoSalvar,
  motivoDoQueDaParaCorrigir,
  SEM_ESPACO_NO_APARELHO,
} from '../../componentes/motivosDaRecusa.ts';
import { lerInteiro, lerNumero } from '../../modulos/rebanho/apoioDoRebanho.ts';
import { AvisoDoLimite } from '../../componentes/AvisoDoLimite.tsx';
import { marcasDoLimite } from '../../componentes/limiteDoTexto.ts';

const FOCO = 'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';

export function MotivoDaRecusa({ erro }: { readonly erro: ErroNoEnvio | null }) {
  if (erro === null) return null;
  return (
    <p className="border-l-3 border-status-danger bg-status-danger-soft p-3 text-base leading-5.5">
      <strong>Motivo:</strong> {motivoDoQueDaParaCorrigir(erro)}
    </p>
  );
}

export function useSalvarCorrecao(item: ItemDaFila) {
  const { perfil, fazendaId, online, sincronizar } = useFazendaNoCampo();
  const { corrigirNoCampo } = useCasosDoCampo();
  const navegar = useNavigate();
  const [recusa, setRecusa] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [segunda, setSegunda] = useState<FatoDoCampo | null>(null);
  const enviar = async (fato: FatoDoCampo, confirmacao: { readonly segundaDistribuicao?: 'confirmada' }) => {
    setRecusa(null);
    setSegunda(null);
    setSalvando(true);
    const resultado = await corrigirNoCampo({
      usuario: perfil.usuario,
      fazendaId,
      id: item.lancamento.id,
      fato,
      ...confirmacao,
    }).catch(() => null);
    setSalvando(false);
    if (resultado === null) {
      setRecusa(SEM_ESPACO_NO_APARELHO);
      return;
    }
    if (!resultado.ok && resultado.erro.codigo === 'cocho_ja_lancado_no_aparelho') {
      setSegunda(fato);
      return;
    }
    if (!resultado.ok) {
      setRecusa(motivoDeNaoSalvar(resultado.erro.codigo));
      return;
    }
    if (online) void sincronizar();
    void navegar(`/campo/${fazendaId}/pendencias`);
  };
  return {
    salvar: (fato: FatoDoCampo) => enviar(fato, {}),
    recusa,
    salvando,
    segunda,
    confirmarSegunda: (fato: FatoDoCampo) => enviar(fato, { segundaDistribuicao: 'confirmada' }),
    cancelarSegunda: () => {
      setSegunda(null);
    },
  };
}

export function BotaoSalvar({
  aoSalvar,
  estado,
  oQueFalta,
}: {
  readonly aoSalvar: () => void;
  readonly estado: 'salvando' | 'pronto';
  readonly oQueFalta?: string | undefined;
}) {
  return (
    <button
      type="button"
      disabled={estado === 'salvando' || oQueFalta !== undefined}
      onClick={aoSalvar}
      className={cn(
        'flex h-18 items-center justify-center gap-2.5 bg-primary text-xl font-semibold text-primary-foreground active:bg-success disabled:opacity-60',
        FOCO,
      )}
    >
      <CircleCheck aria-hidden="true" size={24} />
      {oQueFalta ?? 'Salvar correção'}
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
  linhas = 2,
  limite = 'do_contrato',
}: {
  readonly rotulo: string;
  readonly valor: string;
  readonly aoMudar: (texto: string) => void;
  readonly placeholder?: string;
  readonly linhas?: number;
  readonly limite?: 'do_contrato' | 'sem_limite';
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-base leading-5 font-semibold">
        {rotulo}
      </label>
      <textarea
        id={id}
        rows={linhas}
        value={valor}
        placeholder={placeholder}
        {...(limite === 'do_contrato' ? marcasDoLimite(id, valor) : {})}
        onChange={({ target }) => {
          aoMudar(target.value);
        }}
        className="min-h-14 resize-none border-2 border-input bg-card px-3.5 py-3 text-base leading-5 placeholder:text-muted-foreground focus-visible:border-foreground focus-visible:outline-none aria-invalid:border-destructive"
      />
      {limite === 'do_contrato' ? <AvisoDoLimite campoId={id} texto={valor} /> : null}
    </div>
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
