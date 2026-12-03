import { autorizar } from '@central/dominio';
import { Info, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { EstadoDoCampo } from '../../componentes/EstadoDoCampo.tsx';
import { diaCurto } from '../../componentes/formatos.ts';
import { TelaDoCampo } from '../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { CartaoDoCocho } from './apoio/CartaoDoCocho.tsx';
import { EstadoSemRetiro } from './apoio/EstadoSemRetiro.tsx';
import { diaAnterior } from './apoio/numeros.ts';
import { PainelDoRetroativo } from './apoio/PainelDoRetroativo.tsx';
import { foiLancada, useRotaDoRetiro } from './apoio/useRotaDoRetiro.ts';
import { caminhoDaParada, chaveDaParada } from './apoio/caminhoDaParada.ts';

export const prancheta = 'T-513' as const;

function CochosDoDia({ base }: { readonly base: string }) {
  const rota = useRotaDoRetiro();
  if (rota.tipo !== 'pronta') return <EstadoSemRetiro motivo={rota.tipo} />;
  const semLancamento = rota.itens.filter((item) => !foiLancada(item));
  return (
    <section aria-label="Cochos do dia" className="flex flex-col gap-3">
      <h2 className="text-base leading-5 font-semibold tracking-wider uppercase">
        {`Cochos de ${diaCurto(rota.dia)} · ${String(semLancamento.length)} sem lançamento`}
      </h2>
      {rota.itens.map((item) => (
        <CartaoDoCocho key={chaveDaParada(item.parada)} item={item} para={caminhoDaParada(base, item.parada)} />
      ))}
    </section>
  );
}

function SemPermissao({ voltarPara }: { readonly voltarPara: string }) {
  return (
    <TelaDoCampo titulo="Lançamento retroativo" voltarPara={voltarPara}>
      <EstadoDoCampo icone={ShieldAlert} titulo="Só para administradores" tom="aviso">
        O lançamento de dias passados é feito pelo administrador da fazenda.
      </EstadoDoCampo>
    </TelaDoCampo>
  );
}

export function TelaRetroativo() {
  const { fazendaId, perfil, campo, modoCorrecao, ligarModoCorrecao } = useFazendaNoCampo();
  const navegar = useNavigate();
  const ontem = diaAnterior(campo.hoje);
  const [dia, setDia] = useState(modoCorrecao ?? ontem);
  const base = `/campo/${fazendaId}/distribuicao`;
  const permitido = autorizar(perfil.usuario, { tipo: 'lancar_distribuicao_retroativa' }, { id: fazendaId }).ok;
  const valido = dia !== '' && dia < campo.hoje;
  const ligado = modoCorrecao !== null;
  if (!permitido) return <SemPermissao voltarPara={base} />;
  return (
    <TelaDoCampo titulo="Lançamento retroativo" subtitulo={perfil.email.split('@')[0] ?? ''} voltarPara={base}>
      <PainelDoRetroativo
        ligado={ligado}
        dia={dia}
        ontem={ontem}
        valido={valido}
        aoAlternar={() => {
          ligarModoCorrecao(ligado || !valido ? null : dia);
        }}
        aoMudarDia={(novo) => {
          setDia(novo);
          if (ligado && novo !== '' && novo < campo.hoje) ligarModoCorrecao(novo);
        }}
      />
      {ligado ? <CochosDoDia base={base} /> : null}
      <p className="flex items-start gap-2 bg-secondary p-3 text-base leading-6">
        <Info aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
        <span>
          O lançamento fica com duas datas: <strong>{diaCurto(valido ? dia : campo.hoje)}</strong> (quando aconteceu) e
          hoje (quando foi registrado). As contas usam o dia em que aconteceu.
        </span>
      </p>
      <button
        type="button"
        onClick={() => {
          ligarModoCorrecao(null);
          void navegar(base);
        }}
        className="h-14 border-2 border-input bg-card text-lg font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        Voltar para hoje
      </button>
    </TelaDoCampo>
  );
}
