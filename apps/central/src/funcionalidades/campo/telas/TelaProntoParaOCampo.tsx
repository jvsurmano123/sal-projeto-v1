import { BotaoDeCampo } from '@central/ui';
import { CircleCheck, TriangleAlert } from 'lucide-react';
import { TelaDoCampo } from '../componentes/TelaDoCampo.tsx';
import { numero } from '../componentes/formatos.ts';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';

export const prancheta = 'T-502' as const;

function horaDoPacote(iso: string): string {
  const data = new Date(iso);
  return `${data.toLocaleDateString('pt-BR')} às ${data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
}

function Linha({ rotulo, valor }: { readonly rotulo: string; readonly valor: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 border-b border-border py-2">
      <dt className="text-base">{rotulo}</dt>
      <dd className="text-base font-semibold tabular-nums">{valor}</dd>
    </div>
  );
}

export function TelaProntoParaOCampo() {
  const { campo, online, envio, sincronizar, retiroId, perfil } = useFazendaNoCampo();
  const { foto, baixadoEm, fila } = campo;
  const pendentes = fila.filter(
    ({ situacao, autorId }) => situacao === 'aguardando_envio' && autorId === perfil.usuarioId,
  ).length;
  const faltas = [
    ...(retiroId === null ? ['Escolher o retiro onde você vai trabalhar'] : []),
    ...(pendentes > 0 ? [`Enviar ${String(pendentes)} lançamentos que estão no aparelho`] : []),
  ];
  const pronto = faltas.length === 0;
  return (
    <TelaDoCampo titulo="Pronto para o campo" subtitulo={foto.nome}>
      <section
        className={
          pronto
            ? 'flex items-start gap-3 border-l-3 border-status-ok bg-status-ok-soft p-3 text-status-ok'
            : 'flex items-start gap-3 border-l-3 border-status-warning bg-status-warning-soft p-3 text-status-warning'
        }
      >
        {pronto ? <CircleCheck aria-hidden="true" size={24} /> : <TriangleAlert aria-hidden="true" size={24} />}
        <div className="flex flex-col gap-1 text-base">
          <strong>{pronto ? 'Pronto para lançar sem sinal' : 'Ainda não está pronto'}</strong>
          {faltas.map((falta) => (
            <span key={falta}>{falta}</span>
          ))}
        </div>
      </section>
      <BotaoDeCampo
        onClick={() => void sincronizar()}
        carregando={envio.tipo === 'enviando'}
        {...(online ? {} : { oQueFalta: 'Sem sinal: conecte para atualizar' })}
      >
        Preparar para o campo
      </BotaoDeCampo>
      <section aria-labelledby="dados-no-aparelho">
        <h2 id="dados-no-aparelho" className="text-lg font-semibold">
          Dados no aparelho
        </h2>
        <dl>
          <Linha rotulo="Baixados em" valor={horaDoPacote(baixadoEm)} />
          <Linha rotulo="Retiros" valor={numero(foto.retiros.length)} />
          <Linha rotulo="Pastos" valor={numero(foto.pastos.length)} />
          <Linha rotulo="Lotes" valor={numero(foto.lotes.filter(({ ativo }) => ativo).length)} />
          <Linha rotulo="Cochos" valor={numero(foto.cochos.length)} />
          <Linha rotulo="Lançamentos no aparelho" valor={numero(pendentes)} />
        </dl>
      </section>
    </TelaDoCampo>
  );
}
