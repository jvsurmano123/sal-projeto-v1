import type { ItemDaFila } from '@central/aplicacao';
import { Botao, BotaoDeCampo } from '@central/ui';
import { CloudUpload, Inbox } from 'lucide-react';
import { useState } from 'react';
import { EstadoDoCampo } from '../componentes/EstadoDoCampo.tsx';
import { diaCurto } from '../componentes/formatos.ts';
import { NOME_DO_LANCAMENTO } from '../componentes/rotulosDoLancamento.ts';
import { SeloDaFila } from '../componentes/SeloDaFila.tsx';
import { TelaDoCampo } from '../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { useCasosDoCampo } from '../dados/ProvedorDoCampo.tsx';

export const prancheta = 'T-592' as const;

const ERROS: Readonly<Record<string, string>> = {
  produto_pronto_insuficiente: 'Não havia sacos prontos suficientes no estoque.',
  saldo_insuficiente: 'O saldo não era suficiente.',
  retiro_fora_do_escopo: 'Esse retiro não é seu.',
  acao_fora_do_perfil: 'Seu perfil não pode fazer esse lançamento.',
  lancamento_invalido: 'O lançamento veio incompleto.',
};

function LinhaDaPendencia({ item, aoDescartar }: { readonly item: ItemDaFila; readonly aoDescartar: () => void }) {
  const { lancamento, situacao, erro } = item;
  const recusado = situacao === 'recusado' || situacao === 'rejeitado';
  return (
    <li className="flex flex-col gap-2 border-b border-border py-3">
      <div className="flex items-start justify-between gap-2">
        <span className="flex flex-col">
          <span className="text-base leading-5 font-semibold">{NOME_DO_LANCAMENTO[lancamento.tipo]}</span>
          <span className="text-sm leading-5">{`Dia da fazenda: ${diaCurto(lancamento.diaFato)}`}</span>
        </span>
        <SeloDaFila situacao={situacao} />
      </div>
      {recusado ? (
        <>
          <p className="text-sm leading-5 text-status-danger">
            {erro === null
              ? 'O servidor não aceitou este lançamento.'
              : (ERROS[erro.codigo] ?? `Motivo: ${erro.codigo}`)}
          </p>
          <Botao variante="secundario" onClick={aoDescartar} className="self-start">
            Descartar
          </Botao>
        </>
      ) : null}
    </li>
  );
}

function ConfirmarDescarte({
  aoCancelar,
  aoConfirmar,
}: {
  readonly aoCancelar: () => void;
  readonly aoConfirmar: () => void;
}) {
  return (
    <div
      role="alertdialog"
      aria-label="Descartar lançamento"
      className="flex flex-col gap-3 border-2 border-destructive bg-card p-4"
    >
      <p className="text-base">O lançamento sai do aparelho e não será enviado. Isso não pode ser desfeito.</p>
      <div className="flex gap-2">
        <Botao variante="secundario" onClick={aoCancelar}>
          Cancelar
        </Botao>
        <Botao variante="perigo" onClick={aoConfirmar}>
          Descartar
        </Botao>
      </div>
    </div>
  );
}

function AvisoDeOutros({ quantidade }: { readonly quantidade: number }) {
  if (quantidade === 0) return null;
  return (
    <p className="border-l-3 border-status-warning bg-status-warning-soft p-3 text-base">
      {`${String(quantidade)} lançamentos de outra pessoa estão neste aparelho. Eles só são enviados quando ela entrar.`}
    </p>
  );
}

export function TelaPendencias() {
  const { campo, perfil, online, envio, sincronizar, fazendaId } = useFazendaNoCampo();
  const { descartarDoCampo } = useCasosDoCampo();
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const meus = campo.fila.filter(({ autorId }) => autorId === perfil.usuarioId).toReversed();
  const deOutros = campo.fila.filter(
    ({ autorId, situacao }) => autorId !== perfil.usuarioId && situacao === 'aguardando_envio',
  );
  const pendentes = meus.filter(({ situacao }) => situacao === 'aguardando_envio').length;
  return (
    <TelaDoCampo titulo="Sincronização e pendências" subtitulo={`${String(pendentes)} no aparelho`}>
      <BotaoDeCampo
        onClick={() => {
          void sincronizar();
        }}
        carregando={envio.tipo === 'enviando'}
        {...(online ? {} : { oQueFalta: 'Sem sinal: envia sozinho quando conectar' })}
      >
        <CloudUpload aria-hidden="true" size={24} />
        Enviar agora
      </BotaoDeCampo>
      {envio.tipo === 'falhou' && online ? (
        <p role="alert" className="text-base text-status-danger">
          O envio falhou. Nada foi perdido: tentamos de novo sozinhos.
        </p>
      ) : null}
      <AvisoDeOutros quantidade={deOutros.length} />
      {meus.length === 0 ? (
        <EstadoDoCampo icone={Inbox} titulo="Nada para enviar">
          Os lançamentos que você fizer aparecem aqui até o servidor confirmar.
        </EstadoDoCampo>
      ) : (
        <ul aria-label="Lançamentos deste aparelho" className="flex flex-col">
          {meus.map((item) => (
            <LinhaDaPendencia
              key={item.lancamento.id}
              item={item}
              aoDescartar={() => {
                setConfirmar(item.lancamento.id);
              }}
            />
          ))}
        </ul>
      )}
      {confirmar === null ? null : (
        <ConfirmarDescarte
          aoCancelar={() => {
            setConfirmar(null);
          }}
          aoConfirmar={() => {
            void descartarDoCampo({ fazendaId, id: confirmar, autorId: perfil.usuarioId });
            setConfirmar(null);
          }}
        />
      )}
    </TelaDoCampo>
  );
}
