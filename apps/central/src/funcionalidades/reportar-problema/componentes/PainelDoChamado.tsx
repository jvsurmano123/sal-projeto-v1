import { dadosTecnicosSemSegredo, TAMANHO_MAXIMO_DA_DESCRICAO_DO_CHAMADO } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { Gaveta, TextoLongo, useLeitura } from '../../comum';
import { useEnvioDoChamado, type SituacaoDoEnvioDoChamado } from '../dados/useEnvioDoChamado.ts';
import type { usePainelDoChamado } from '../dados/usePainelDoChamado.ts';
import type { PortasDoReportarProblema } from '../portas.ts';
import {
  TEXTO_DO_CONSENTIMENTO,
  TEXTO_DO_CONSULTOR_PRIMEIRO,
  TEXTO_DO_SUCESSO,
  TEXTO_SEM_INTERNET,
} from '../textos.ts';
import { DadosTecnicos, PreviaDaCaptura } from './CapturaDaTela.tsx';
import { SeusChamados } from './SeusChamados.tsx';

type Painel = ReturnType<typeof usePainelDoChamado>;

function AvisoDoChamado({ situacao }: { readonly situacao: SituacaoDoEnvioDoChamado }) {
  if (situacao.tipo === 'enviado') {
    return (
      <p role="status" className="border-l-3 border-status-ok bg-status-ok-soft p-3 text-sm text-foreground">
        {TEXTO_DO_SUCESSO}
      </p>
    );
  }
  if (situacao.tipo !== 'falhou') return null;
  const semInternet = situacao.texto === TEXTO_SEM_INTERNET;
  return (
    <p
      role="alert"
      className={`border-l-3 p-3 text-sm text-foreground ${semInternet ? 'border-status-offline bg-status-offline-soft' : 'border-destructive bg-status-danger-soft'}`}
    >
      {situacao.texto}
    </p>
  );
}

function RodapeDoChamado(props: {
  readonly situacao: SituacaoDoEnvioDoChamado;
  readonly aoFechar: () => void;
  readonly aoEnviar: () => void;
}) {
  return (
    <>
      <p className="w-full text-sm text-muted-foreground">{TEXTO_DO_CONSENTIMENTO}</p>
      <Botao variante="secundario" className="min-h-11" onClick={props.aoFechar}>
        Cancelar
      </Botao>
      <Botao
        className="min-h-11"
        carregando={props.situacao.tipo === 'enviando'}
        textoCarregando="Enviando…"
        onClick={props.aoEnviar}
      >
        {props.situacao.tipo === 'falhou' ? 'Tentar de novo' : 'Enviar'}
      </Botao>
    </>
  );
}

function erroDaDescricao(descricao: string): string | undefined {
  if (descricao.trim() === '') return 'Descreva o problema.';
  if (descricao.trim().length > TAMANHO_MAXIMO_DA_DESCRICAO_DO_CHAMADO) {
    return `Use no máximo ${String(TAMANHO_MAXIMO_DA_DESCRICAO_DO_CHAMADO)} caracteres.`;
  }
  return undefined;
}

export function PainelDoChamado({
  portas,
  painel,
}: {
  readonly portas: PortasDoReportarProblema;
  readonly painel: Painel;
}) {
  const meus = useLeitura(portas.canal.lerMeusChamados);
  const [descricao, setDescricao] = useState('');
  const [erro, setErro] = useState<string | undefined>(undefined);
  const [tecnicos] = useState(() => dadosTecnicosSemSegredo(portas.aparelho.lerDadosTecnicos()));
  const envio = useEnvioDoChamado(portas, () => {
    setDescricao('');
    painel.removerCaptura();
    meus.atualizar();
  });
  const enviar = () => {
    const problema = erroDaDescricao(descricao);
    setErro(problema);
    if (problema === undefined) envio.enviar({ descricao, rota: painel.rota, captura: painel.captura });
  };
  return (
    <Gaveta
      titulo="Reportar problema"
      aoFechar={painel.fechar}
      rodape={<RodapeDoChamado situacao={envio.situacao} aoFechar={painel.fechar} aoEnviar={enviar} />}
    >
      <p className="border-l-3 border-status-info bg-status-info-soft p-3 text-sm text-foreground">
        {TEXTO_DO_CONSULTOR_PRIMEIRO}
      </p>
      <TextoLongo rotulo="O que aconteceu?" valor={descricao} aoMudar={setDescricao} erro={erro} linhas={4} />
      <PreviaDaCaptura captura={painel.captura} aoRemover={painel.removerCaptura} />
      <DadosTecnicos tecnicos={tecnicos} />
      <AvisoDoChamado situacao={envio.situacao} />
      <SeusChamados leitura={meus.situacao} emFoco={painel.emFoco} aoTentarDeNovo={meus.atualizar} />
    </Gaveta>
  );
}
