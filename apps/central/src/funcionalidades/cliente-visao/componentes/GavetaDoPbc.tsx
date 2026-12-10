import type { DadosDoPbcDaTelaDeVisao } from '@central/aplicacao';
import { Botao, cn } from '@central/ui';
import { useId, useState } from 'react';
import { Dialogo } from '../../cliente/index.ts';
import { TEXTO_DO_TOM } from './NumeroDoPbc.tsx';

export type ModoDaGaveta = 'lotacao' | 'nota';

function TabelaDaLotacao({ detalhe }: { readonly detalhe: DadosDoPbcDaTelaDeVisao['detalheDaLotacao'] }) {
  return (
    <table aria-label="Lotação por pasto" className="w-full border-collapse text-sm">
      <thead className="bg-secondary text-xs font-semibold text-muted-foreground">
        <tr>
          <th scope="col" className="px-3 py-2 text-left">
            Pasto
          </th>
          <th scope="col" className="px-3 py-2 text-right">
            UA/ha
          </th>
          <th scope="col" className="px-3 py-2 text-right">
            Situação
          </th>
        </tr>
      </thead>
      <tbody>
        {detalhe.linhas.map((linha) => (
          <tr
            key={linha.pasto}
            className={cn('border-t border-border', linha.tom === 'fora' && 'text-muted-foreground')}
          >
            <th scope="row" className="px-3 py-2.5 text-left font-normal">
              {linha.pasto}
            </th>
            <td className="px-3 text-right tabular-nums">{linha.uaHa}</td>
            <td
              className={cn(
                'px-3 text-right text-xs font-medium',
                linha.tom === 'fora' ? 'text-muted-foreground' : TEXTO_DO_TOM[linha.tom],
              )}
            >
              {linha.situacao}
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="border-t-2 border-foreground font-semibold">
          <th scope="row" className="px-3 py-2.5 text-left">
            {detalhe.total.rotulo}
          </th>
          <td className="px-3 text-right tabular-nums">{detalhe.total.uaHa}</td>
          <td className="px-3 text-right text-xs font-medium text-muted-foreground">{detalhe.total.nota}</td>
        </tr>
      </tfoot>
    </table>
  );
}

type VisibilidadeDaNota = 'publica' | 'privada';

function EscolhaDaVisibilidade(props: {
  readonly visibilidade: VisibilidadeDaNota;
  readonly aoEscolher: (visibilidade: VisibilidadeDaNota) => void;
}) {
  return (
    <fieldset className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
      <legend className="sr-only">Quem vê a nota</legend>
      {(['publica', 'privada'] as const).map((opcao) => (
        <label key={opcao} className="flex min-h-11 items-center gap-2 lg:min-h-8">
          <input
            type="radio"
            name="visibilidade-da-nota"
            checked={props.visibilidade === opcao}
            onChange={() => {
              props.aoEscolher(opcao);
            }}
            className="size-4 accent-primary"
          />
          {opcao === 'publica' ? 'Pública · o cliente vê' : 'Privada · só Máxima'}
        </label>
      ))}
    </fieldset>
  );
}

export type SalvarNotaDoPbc = (texto: string, visibilidade: 'publica' | 'privada') => Promise<string | null>;

function FormularioDeNota(props: { readonly aoSalvar: SalvarNotaDoPbc }) {
  const idDoTexto = useId();
  const idDoErro = useId();
  const [texto, setTexto] = useState('');
  const [visibilidade, setVisibilidade] = useState<'publica' | 'privada'>('publica');
  const [salvando, setSalvando] = useState<'sim' | 'nao'>('nao');
  const [erro, setErro] = useState<string | null>(null);
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(evento) => {
        evento.preventDefault();
        if (texto.trim() === '' || salvando === 'sim') return;
        setSalvando('sim');
        setErro(null);
        void props.aoSalvar(texto.trim(), visibilidade).then((falhou) => {
          setSalvando('nao');
          setErro(falhou);
        });
      }}
    >
      <label htmlFor={idDoTexto} className="text-sm font-medium text-foreground">
        Nota sobre este indicador
      </label>
      <textarea
        id={idDoTexto}
        rows={3}
        value={texto}
        onChange={(evento) => {
          setTexto(evento.target.value);
        }}
        aria-describedby={erro === null ? undefined : idDoErro}
        className="border border-input bg-card px-3 py-2 text-sm text-foreground"
      />
      <EscolhaDaVisibilidade visibilidade={visibilidade} aoEscolher={setVisibilidade} />
      {erro === null ? null : (
        <p id={idDoErro} role="alert" className="text-sm leading-5 text-destructive">
          {erro}
        </p>
      )}
      <div className="flex justify-end">
        <Botao type="submit" disabled={salvando === 'sim'}>
          {salvando === 'sim' ? 'Salvando…' : 'Salvar nota'}
        </Botao>
      </div>
    </form>
  );
}

export function GavetaDoPbc(props: {
  readonly modo: ModoDaGaveta;
  readonly detalhe: DadosDoPbcDaTelaDeVisao['detalheDaLotacao'];
  readonly aoFechar: () => void;
  readonly aoSalvarNota?: SalvarNotaDoPbc;
  readonly aoAbrirHistorico: () => void;
}) {
  const { detalhe } = props;
  const lotacao = props.modo === 'lotacao';
  return (
    <Dialogo
      forma="gaveta"
      sobretitulo={lotacao ? detalhe.sobretitulo : 'Notas nos indicadores'}
      titulo={lotacao ? detalhe.titulo : 'Nova nota'}
      aoFechar={props.aoFechar}
    >
      {lotacao ? (
        <>
          <p className="text-[13px] text-muted-foreground">{detalhe.trilha.join(' › ')}</p>
          <TabelaDaLotacao detalhe={detalhe} />
          <Botao variante="texto" onClick={props.aoAbrirHistorico}>
            {detalhe.historico}
          </Botao>
        </>
      ) : null}
      {props.aoSalvarNota === undefined ? null : <FormularioDeNota aoSalvar={props.aoSalvarNota} />}
    </Dialogo>
  );
}
