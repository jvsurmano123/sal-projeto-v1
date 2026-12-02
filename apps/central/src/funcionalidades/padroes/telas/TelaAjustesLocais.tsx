import type { PadraoDeManejoDaFazenda } from '@central/aplicacao';
import type { AjusteLocalDaFazenda } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useParams } from 'react-router';
import { usePapeisDaSessao } from '../../acesso';
import { AvisoDaTela } from '../../casca';
import { EsperaDaTela, ehSemPermissao, FalhaDaTela } from '../componentes/EstadosDaTela.tsx';
import { FormularioDeAjuste } from '../componentes/FormularioDeAjuste.tsx';
import { TabelaDeAjustes } from '../componentes/TabelaDeAjustes.tsx';
import { useAjusteDaFazenda } from '../dados/useAjusteDaFazenda.ts';

export const prancheta = 'T-281' as const;

type Envio =
  | { readonly situacao: 'parado' }
  | { readonly situacao: 'salvando' }
  | { readonly situacao: 'falhou'; readonly codigo: string };

const MENSAGEM_DO_ENVIO: Readonly<Record<string, string>> = {
  sem_conexao: 'Sem sinal: o ajuste não foi salvo. Confira a conexão e tente de novo.',
  ajuste_local_sem_justificativa: 'Escreva a justificativa antes de salvar.',
  parametro_de_manejo_invalido: 'O valor informado não vale. Use um percentual maior que zero.',
  sem_vinculo_com_a_fazenda: 'Só o consultor da carteira desta fazenda faz ajuste local.',
  acao_fora_do_perfil: 'Só o consultor da carteira desta fazenda faz ajuste local.',
};

function CabecalhoDosAjustes(props: { readonly podeAjustar: 'sim' | 'nao'; readonly aoNovoAjuste: () => void }) {
  return (
    <div className="flex items-end gap-6">
      <div className="flex grow basis-0 flex-col gap-1">
        <p className="text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
          T-281 · Cadastro › Ajustes locais (D-048)
        </p>
        <h2 className="font-display text-titulo-2 font-semibold text-foreground">
          Ajustes locais · manejo de pastagem
        </h2>
        <p className="text-sm leading-5 text-muted-foreground">
          Onde esta fazenda foge do Padrão Máxima, e por quê. Todo o resto segue o padrão.
        </p>
      </div>
      {props.podeAjustar === 'sim' ? (
        <Botao variante="secundario" onClick={props.aoNovoAjuste}>
          + Novo ajuste
        </Botao>
      ) : null}
    </div>
  );
}

function AjustesDaFazenda(props: {
  readonly padrao: PadraoDeManejoDaFazenda;
  readonly podeAjustar: 'sim' | 'nao';
  readonly ajustar: (ajuste: AjusteLocalDaFazenda) => Promise<{ readonly ok: boolean; readonly codigo?: string }>;
}) {
  const [abrirFormulario, setAbrirFormulario] = useState<'sim' | 'nao'>('nao');
  const [envio, setEnvio] = useState<Envio>({ situacao: 'parado' });
  const { padrao } = props;
  return (
    <section aria-label="Ajustes locais" className="flex flex-col gap-6 px-12 pt-8 pb-12">
      <CabecalhoDosAjustes
        podeAjustar={props.podeAjustar}
        aoNovoAjuste={() => {
          setAbrirFormulario('sim');
        }}
      />
      {padrao.ajuste === null ? (
        <AvisoDaTela nivel={2} titulo="Esta fazenda segue o Padrão Máxima em tudo">
          Nenhum ajuste local. Quando a fazenda fugir do padrão, registre o ajuste com a justificativa.
        </AvisoDaTela>
      ) : (
        <TabelaDeAjustes padrao={padrao} />
      )}
      {envio.situacao === 'falhou' ? (
        <p
          role="alert"
          className="border-l-3 border-destructive bg-status-danger-soft p-3 text-sm leading-5 text-foreground"
        >
          {MENSAGEM_DO_ENVIO[envio.codigo] ?? 'O servidor não respondeu. Tente de novo em alguns minutos.'}
        </p>
      ) : null}
      {abrirFormulario === 'sim' && props.podeAjustar === 'sim' ? (
        <FormularioDeAjuste
          padrao={padrao.parametrosDoPadrao}
          versaoDoPadrao={padrao.versaoUsada.numero}
          valoresAtuais={padrao.ajuste?.ajuste.valores ?? {}}
          salvando={envio.situacao === 'salvando' ? 'sim' : 'nao'}
          aoCancelar={() => {
            setAbrirFormulario('nao');
          }}
          aoSalvar={(ajuste) => {
            setEnvio({ situacao: 'salvando' });
            void props.ajustar(ajuste).then((resultado) => {
              setEnvio(resultado.ok ? { situacao: 'parado' } : { situacao: 'falhou', codigo: resultado.codigo ?? '' });
              if (resultado.ok) setAbrirFormulario('nao');
            });
          }}
        />
      ) : null}
    </section>
  );
}

export function TelaAjustesLocais() {
  const { fazendaId = '' } = useParams();
  const papeis = usePapeisDaSessao();
  const { leitura, tentarDeNovo, recarregar, ajustar } = useAjusteDaFazenda(fazendaId);
  if (leitura.tipo === 'carregando') {
    return (
      <div className="px-12 pt-8">
        <EsperaDaTela rotulo="Abrindo os ajustes locais…" />
      </div>
    );
  }
  if (leitura.tipo === 'falhou') {
    return (
      <div className="px-12 pt-8">
        <SituacaoSemAjustes erro={leitura.erro} aoTentarDeNovo={tentarDeNovo} />
      </div>
    );
  }
  return (
    <AjustesDaFazenda
      padrao={leitura.valor}
      podeAjustar={papeis.includes('consultor') ? 'sim' : 'nao'}
      ajustar={async (ajuste) => {
        const resultado = await ajustar(ajuste);
        if (resultado.ok) recarregar();
        return resultado.ok ? { ok: true } : { ok: false, codigo: resultado.erro.codigo };
      }}
    />
  );
}

function SituacaoSemAjustes(props: {
  readonly erro: { readonly codigo: string };
  readonly aoTentarDeNovo: () => void;
}) {
  if (ehSemPermissao(props.erro)) {
    return (
      <AvisoDaTela nivel={2} titulo="Os ajustes locais são do consultor da fazenda">
        Só quem atende esta fazenda vê e registra os ajustes locais do Padrão Máxima.
      </AvisoDaTela>
    );
  }
  if (props.erro.codigo === 'padrao_sem_versao_publicada') {
    return (
      <AvisoDaTela nivel={2} titulo="O Padrão Máxima ainda não foi publicado">
        Os ajustes locais partem da versão publicada dos parâmetros de manejo. Fale com a diretoria técnica.
      </AvisoDaTela>
    );
  }
  return <FalhaDaTela erro={props.erro} oQue="Os ajustes locais" aoTentarDeNovo={props.aoTentarDeNovo} />;
}
