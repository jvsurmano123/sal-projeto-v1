import { cn } from '@central/ui';
import { CircleCheck, LoaderCircle, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import type { ProntidaoNaTela } from '../../dados/useProntidaoDoCampo.ts';
import { EscolhaDoRetiro } from '../EscolhaDoRetiro.tsx';
import { tituloDaProntidao, type FaltaDoCampo, type ProntidaoDoCampo } from '../prontidao.ts';
import { AbrirDeNovo, AcaoDoCampo } from './AcaoDoCampo.tsx';
import { BaixarDados } from './BaixarDados.tsx';
import { AVISO_DO_REGISTRO, textoDeAbrirSemSinal } from './textosDoAparelho.ts';

type Visual = { readonly Icone: LucideIcon; readonly fundo: string; readonly texto: string };

const PRONTO: Visual = {
  Icone: CircleCheck,
  fundo: 'border-status-ok bg-status-ok-soft',
  texto: 'text-status-ok',
};

const VISUAL: Readonly<Record<ProntidaoDoCampo['situacao'], Visual>> = {
  lendo: {
    Icone: LoaderCircle,
    fundo: 'border-status-offline bg-status-offline-soft',
    texto: 'text-status-offline',
  },
  pronto: PRONTO,
  pronto_com_aviso: PRONTO,
  falta: {
    Icone: TriangleAlert,
    fundo: 'border-status-warning bg-status-warning-soft',
    texto: 'text-status-warning',
  },
};

function EscolherRetiro() {
  const { campo, retiros } = useFazendaNoCampo();
  const [lista, setLista] = useState<'aberta' | 'fechada'>('fechada');
  if (campo.baixadoEm === '' && retiros.length === 0) return null;
  if (retiros.length === 0) {
    return <p className="text-base leading-5">Nenhum retiro liberado para você. Fale com quem cuida do seu acesso.</p>;
  }
  if (lista === 'aberta') {
    return (
      <EscolhaDoRetiro
        aoEscolher={() => {
          setLista('fechada');
        }}
      />
    );
  }
  return (
    <AcaoDoCampo
      rotulo="Escolher retiro"
      aoClicar={() => {
        setLista('aberta');
      }}
    />
  );
}

function AbrirSemSinal({ prontidao, aparelho }: ProntidaoNaTela) {
  const { online, fazendaId } = useFazendaNoCampo();
  const guardados = prontidao.pendentes + prontidao.problemas;
  const { abreSemSinal } = aparelho;
  return (
    <>
      <p className="text-base leading-5">
        {textoDeAbrirSemSinal(abreSemSinal, { conexao: online ? 'com_internet' : 'sem_internet', guardados })}
      </p>
      {abreSemSinal === 'nao' && online ? <AbrirDeNovo /> : null}
      {abreSemSinal === 'sem_suporte' && guardados > 0 ? (
        <Link
          to={`/campo/${fazendaId}/pendencias`}
          className="flex min-h-12 items-center self-start text-base leading-5 font-semibold text-primary underline focus-visible:outline-3 focus-visible:outline-foreground"
        >
          Ver pendências
        </Link>
      ) : null}
    </>
  );
}

function ProtegerDados({ pedidoDeProtecao, proteger }: ProntidaoNaTela) {
  return (
    <>
      <AcaoDoCampo rotulo="Proteger os dados" aoClicar={() => void proteger()} />
      <p role="status" aria-live="polite" className="text-base leading-5">
        {pedidoDeProtecao === 'recusado'
          ? 'O celular não aceitou proteger agora. Coloque a Central na tela inicial e tente de novo.'
          : null}
      </p>
    </>
  );
}

function AcaoDaFalta({
  tipo,
  conferido,
}: {
  readonly tipo: FaltaDoCampo['tipo'];
  readonly conferido: ProntidaoNaTela;
}) {
  switch (tipo) {
    case 'dados':
      return <BaixarDados vez="primeira" />;
    case 'retiro':
      return <EscolherRetiro />;
    case 'abrir_sem_sinal':
      return <AbrirSemSinal {...conferido} />;
    case 'protecao':
      return <ProtegerDados {...conferido} />;
  }
}

export function BlocoDaProntidao({ conferido }: { readonly conferido: ProntidaoNaTela }) {
  const { situacao, faltas } = conferido.prontidao;
  const { Icone, fundo, texto } = VISUAL[situacao];
  return (
    <section aria-label="Situação deste aparelho" className={cn('flex flex-col gap-3 border-b-2 p-4', fundo)}>
      <div role="status" aria-live="polite" className="flex flex-col gap-2">
        <p className={cn('flex items-center gap-2.5 text-lg leading-5.5 font-bold', texto)}>
          <Icone
            aria-hidden="true"
            size={24}
            className={cn('shrink-0', situacao === 'lendo' && 'motion-safe:animate-spin')}
          />
          {tituloDaProntidao(conferido.prontidao)}
        </p>
        {situacao === 'pronto_com_aviso' ? <p className="text-base leading-5">{AVISO_DO_REGISTRO}</p> : null}
      </div>
      {situacao === 'falta' ? (
        <>
          <p className="text-base leading-4.5 font-semibold">O que falta:</p>
          <ul aria-label="O que falta" className="flex flex-col gap-4">
            {faltas.map((falta) => (
              <li key={falta.tipo} className="flex flex-col gap-2">
                <p className="text-base leading-5 font-semibold">{falta.texto}</p>
                <AcaoDaFalta tipo={falta.tipo} conferido={conferido} />
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
