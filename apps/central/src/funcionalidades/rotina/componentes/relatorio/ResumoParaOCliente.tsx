import { TITULOS_DO_RELATORIO } from '@central/dominio';
import { Botao } from '@central/ui';
import { useId } from 'react';
import { avisoDoLimiteDoResumo } from '../../dados/limiteDoResumo.ts';
import type { EdicaoDoRelatorio } from '../../dados/useEdicaoDoRelatorio.ts';
import { horaDe } from '../../textos.ts';

const AJUDA = 'Em poucas linhas: como está a fazenda e o que é mais urgente.';
const LINHAS_DO_RESUMO = 6;

function DoisTextos({ edicao, outro }: { readonly edicao: EdicaoDoRelatorio; readonly outro: string }) {
  const meu = edicao.montado.resumo.texto;
  const ficarCom = (texto: string) => {
    void edicao.salvador.ficarCom(texto);
  };
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 border-l-3 border-status-warning bg-status-warning-soft p-3 text-sm"
    >
      <p className="font-semibold">Este resumo mudou em outro lugar. Nada foi apagado: escolha o texto que vale.</p>
      <div className="grid gap-3 md:grid-cols-2">
        {[
          { titulo: 'O texto desta tela', texto: meu },
          { titulo: 'O texto do outro lugar', texto: outro },
        ].map(({ titulo, texto }) => (
          <section key={titulo} aria-label={titulo} className="min-w-0 border border-border bg-card p-3">
            <h3 className="font-semibold">{titulo}</h3>
            <p className="break-words whitespace-pre-line">{texto}</p>
          </section>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Botao
          className="h-11"
          onClick={() => {
            ficarCom(meu);
          }}
        >
          Ficar com o desta tela
        </Botao>
        <Botao
          variante="secundario"
          className="h-11"
          onClick={() => {
            ficarCom(outro);
          }}
        >
          Ficar com o do outro lugar
        </Botao>
        <Botao
          variante="secundario"
          className="h-11"
          onClick={() => {
            ficarCom(`${outro}\n${meu}`);
          }}
        >
          Juntar os dois
        </Botao>
      </div>
    </div>
  );
}

function Salvamento({ edicao }: { readonly edicao: EdicaoDoRelatorio }) {
  const { envio, pendente, salvoEm, salvador } = edicao;
  const { texto: resumo } = edicao.montado.resumo;
  if (envio.tipo === 'mudou') return <DoisTextos edicao={edicao} outro={envio.outro} />;
  if (edicao.longoDemais) {
    return (
      <p role="status" className="border-l-3 border-destructive bg-status-danger-soft px-3 py-2 text-sm">
        {avisoDoLimiteDoResumo(resumo)}
      </p>
    );
  }
  if (envio.tipo === 'falhou') {
    return (
      <p role="alert" className="border-l-3 border-destructive bg-status-danger-soft px-3 py-1 text-sm">
        {'Não salvou. Seu texto continua aqui. '}
        <button
          type="button"
          className="min-h-11 font-semibold underline"
          onClick={() => {
            void salvador.salvarAgora();
          }}
        >
          Tentar de novo
        </button>
      </p>
    );
  }
  const texto =
    envio.tipo === 'salvando' || pendente ? 'Salvando…' : salvoEm === null ? '' : `Salvo às ${horaDe(salvoEm)}`;
  return (
    <p role="status" className="min-h-5 text-sm text-muted-foreground">
      {texto}
    </p>
  );
}

function ObservacoesForaDoResumo({
  edicao,
  observacoes,
}: {
  readonly edicao: EdicaoDoRelatorio;
  readonly observacoes: string;
}) {
  const { texto } = edicao.montado.resumo;
  const escritas = new Set(texto.split('\n').map((linha) => linha.trim()));
  const fora = observacoes
    .split('\n')
    .map((linha) => linha.trim())
    .filter((linha) => linha !== '' && !escritas.has(linha));
  if (fora.length === 0) return null;
  return (
    <details className="border-t border-border pt-2 text-sm">
      <summary className="min-h-11 cursor-pointer py-3 font-medium">Observações da visita fora do resumo</summary>
      <p className="break-words whitespace-pre-line text-muted-foreground">{fora.join('\n')}</p>
      <Botao
        variante="secundario"
        className="mt-2 h-11"
        onClick={() => {
          edicao.escrever([texto.trimEnd(), ...fora].filter((parte) => parte !== '').join('\n'));
        }}
      >
        Juntar ao resumo
      </Botao>
    </details>
  );
}

export function ResumoParaOCliente(props: {
  readonly edicao: EdicaoDoRelatorio;
  readonly observacoes: string;
  readonly escrita: 'pode' | 'so_le';
}) {
  const id = useId();
  const { edicao, escrita } = props;
  const { texto } = edicao.montado.resumo;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2 p-4">
      <h2 id={id} className="font-body text-titulo-3 font-semibold">
        {TITULOS_DO_RELATORIO.resumo}
      </h2>
      {escrita === 'so_le' ? (
        <p className="text-sm break-words whitespace-pre-line">{texto.trim() === '' ? 'Ainda sem resumo.' : texto}</p>
      ) : (
        <>
          <p id={`${id}-ajuda`} className="text-sm text-muted-foreground">
            {AJUDA}
          </p>
          <textarea
            aria-labelledby={id}
            aria-describedby={`${id}-ajuda`}
            aria-invalid={edicao.longoDemais}
            rows={LINHAS_DO_RESUMO}
            value={texto}
            onChange={(evento) => {
              edicao.escrever(evento.target.value);
            }}
            onBlur={() => {
              if (edicao.pendente && edicao.envio.tipo === 'parado') void edicao.salvador.salvarAgora();
            }}
            className="w-full min-w-0 border border-input bg-card p-3 text-base text-foreground md:text-sm"
          />
          <Salvamento edicao={edicao} />
          <ObservacoesForaDoResumo edicao={edicao} observacoes={props.observacoes} />
        </>
      )}
    </section>
  );
}
