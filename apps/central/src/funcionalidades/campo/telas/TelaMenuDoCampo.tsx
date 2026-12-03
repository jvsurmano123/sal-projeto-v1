import { Botao } from '@central/ui';
import { BookOpen, ChevronRight, CloudUpload, LogOut, MapPin, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { TelaDoCampo } from '../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { useCasosDoCampo } from '../dados/ProvedorDoCampo.tsx';

const ITEM =
  'flex min-h-14 items-center gap-3 border-b border-border px-1 text-base font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary active:bg-secondary';

function EscolhaDoRetiro() {
  const { campo, retiros, retiroId, escolherRetiro } = useFazendaNoCampo();
  if (retiros.length <= 1) return null;
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="flex items-center gap-2 pb-2 text-lg font-semibold">
        <MapPin aria-hidden="true" size={20} />
        Retiro
      </legend>
      {campo.foto.retiros
        .filter(({ id }) => retiros.includes(id))
        .map(({ id, nome }) => (
          <label key={id} className="flex min-h-12 items-center gap-3 border-2 border-input bg-card px-3 text-base">
            <input
              type="radio"
              name="retiro"
              checked={retiroId === id}
              onChange={() => {
                escolherRetiro(id);
              }}
              className="size-5"
            />
            {nome}
          </label>
        ))}
    </fieldset>
  );
}

export function TelaMenuDoCampo() {
  const { fazendaId, campo, perfil } = useFazendaNoCampo();
  const { sairDoCampo } = useCasosDoCampo();
  const navegar = useNavigate();
  const [saindo, setSaindo] = useState(false);
  const base = `/campo/${fazendaId}`;
  const naoEnviados = campo.fila.filter(
    ({ situacao, autorId }) => situacao === 'aguardando_envio' && autorId === perfil.usuarioId,
  ).length;
  return (
    <TelaDoCampo titulo="Menu">
      <nav aria-label="Menu do campo" className="flex flex-col">
        <Link to={`${base}/pronto`} className={ITEM}>
          <ShieldCheck aria-hidden="true" size={24} />
          <span className="grow">Pronto para o campo</span>
          <ChevronRight aria-hidden="true" size={20} />
        </Link>
        <Link to={`${base}/pendencias`} className={ITEM}>
          <CloudUpload aria-hidden="true" size={24} />
          <span className="grow">Pendências de envio</span>
          <span className="tabular-nums">{naoEnviados}</span>
        </Link>
        <Link to={`${base}/como-fazer`} className={ITEM}>
          <BookOpen aria-hidden="true" size={24} />
          <span className="grow">Como fazer</span>
          <ChevronRight aria-hidden="true" size={20} />
        </Link>
      </nav>
      <EscolhaDoRetiro />
      <section className="flex flex-col gap-2 pt-4">
        {naoEnviados > 0 ? (
          <p className="border-l-3 border-status-warning bg-status-warning-soft p-3 text-base text-foreground">
            {`${String(naoEnviados)} lançamentos ainda não foram enviados. Eles continuam guardados no aparelho e vão quando você entrar de novo.`}
          </p>
        ) : null}
        <Botao
          variante="secundario"
          carregando={saindo}
          onClick={() => {
            setSaindo(true);
            void sairDoCampo().then(() => navegar('/entrar?voltar=%2Fcampo'));
          }}
        >
          <LogOut aria-hidden="true" size={20} />
          Sair
        </Botao>
      </section>
    </TelaDoCampo>
  );
}
