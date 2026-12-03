import type { TermoDeUso } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Marcador } from '../../comum';
import { useSairDaCentral } from '../dados/useSairDaCentral';
import { AvisoDeAcesso } from './AvisoDeAcesso';
import { CabecalhoDeAcesso } from './MolduraDeAcesso';

type Aceite = 'pendente' | 'marcado' | 'gravando' | 'falhou';

function textoDaData(dia: string): string {
  const [ano = '', mes = '', diaDoMes = ''] = dia.split('-');
  return `${diaDoMes}/${mes}/${ano}`;
}

function Paragrafos({ paragrafos }: { readonly paragrafos: ReadonlyArray<string> }) {
  return paragrafos.map((paragrafo, posicao) => (
    <p
      key={paragrafo}
      className={
        posicao === 0
          ? 'border-l-3 border-status-info bg-status-info-soft p-3 text-sm leading-5'
          : 'text-xs leading-4 text-muted-foreground'
      }
    >
      {paragrafo}
    </p>
  ));
}

export function ConteudoDoTermo({ termo, aoAceitar }: { readonly termo: TermoDeUso; readonly aoAceitar: () => void }) {
  const { acesso } = useCasosDeUso();
  const { situacao: saida, sair } = useSairDaCentral();
  const [aceite, setAceite] = useState<Aceite>('pendente');
  const aceitar = () => {
    setAceite('gravando');
    void acesso.termo.aceitar(termo.versao).then((gravado) => {
      if (gravado.ok) aoAceitar();
      else setAceite('falhou');
    });
  };
  return (
    <div className="flex flex-col gap-4">
      <CabecalhoDeAcesso titulo="Antes de começar">{termo.resumo}</CabecalhoDeAcesso>
      <p className="text-sm text-muted-foreground">
        Termo de uso, versão {String(termo.versao)} · {textoDaData(termo.publicadoEm)}
      </p>
      <Paragrafos paragrafos={termo.paragrafos} />
      <div className="border border-border bg-card px-3">
        <Marcador
          rotulo="Li e aceito o termo de uso (obrigatório)"
          checked={aceite !== 'pendente'}
          aoMudar={(marcado) => {
            setAceite(marcado ? 'marcado' : 'pendente');
          }}
        />
      </div>
      {aceite === 'falhou' ? (
        <AvisoDeAcesso tom="perigo" titulo="O aceite não foi gravado">
          Confira a conexão e tente de novo. Sem o aceite, a Central não abre.
        </AvisoDeAcesso>
      ) : null}
      <Botao
        className="h-12 justify-center"
        disabled={aceite === 'pendente'}
        carregando={aceite === 'gravando'}
        textoCarregando="Gravando o aceite…"
        onClick={aceitar}
      >
        Aceitar e continuar
      </Botao>
      <Botao
        variante="secundario"
        className="h-12 justify-center"
        carregando={saida === 'saindo'}
        textoCarregando="Saindo…"
        onClick={sair}
      >
        Agora não
      </Botao>
    </div>
  );
}
