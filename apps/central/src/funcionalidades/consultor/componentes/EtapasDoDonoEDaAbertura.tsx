import { Botao, SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { caminhoNaFazenda, LinkComoBotao } from '../../casca';
import { Entrada } from '../../comum';
import type { ImplantacaoDaFazenda } from '../tipos.ts';

export const MENSAGEM_DA_FAZENDA_ABERTA =
  'A partir de agora esta fazenda lança só na Central. Oriente a fazenda a enviar o que ficou pendente no app antigo e a parar de lançar lá; o app antigo fica só para consulta.';

export type DonoPorEmail = { readonly nome: string; readonly email: string };
export type DonoSemEmail = { readonly nome: string; readonly nomeDeUsuario: string };
export type CodigoDoDono = { readonly nomeDeUsuario: string; readonly codigo: string };

function ConviteDoDono(props: { readonly aoConvidar: (dono: DonoPorEmail) => void }) {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  return (
    <div className="flex flex-col gap-2 border border-border bg-card p-4">
      <h3 className="font-body text-titulo-3 font-semibold text-foreground">Dono com e-mail</h3>
      <Entrada rotulo="Nome do dono" valor={nome} aoMudar={setNome} />
      <Entrada rotulo="E-mail do dono" valor={email} aoMudar={setEmail} />
      <div>
        <Botao
          variante="secundario"
          disabled={nome.trim() === '' || email.trim() === ''}
          onClick={() => {
            props.aoConvidar({ nome: nome.trim(), email: email.trim() });
          }}
        >
          Convidar o dono
        </Botao>
      </div>
    </div>
  );
}

function DonoSemEmailNaTela(props: {
  readonly aoCriar: (dono: DonoSemEmail) => void;
  readonly codigo: CodigoDoDono | null;
}) {
  const [nome, setNome] = useState('');
  const [nomeDeUsuario, setNomeDeUsuario] = useState('');
  return (
    <div className="flex flex-col gap-2 border border-border bg-card p-4">
      <h3 className="font-body text-titulo-3 font-semibold text-foreground">Dono sem e-mail</h3>
      <Entrada rotulo="Nome do dono sem e-mail" valor={nome} aoMudar={setNome} />
      <Entrada rotulo="Nome de usuário (opcional)" valor={nomeDeUsuario} aoMudar={setNomeDeUsuario} />
      <div>
        <Botao
          variante="secundario"
          disabled={nome.trim() === '' || props.codigo !== null}
          onClick={() => {
            props.aoCriar({ nome: nome.trim(), nomeDeUsuario: nomeDeUsuario.trim() });
          }}
        >
          Criar o dono sem e-mail
        </Botao>
      </div>
      {props.codigo === null ? null : (
        <div role="status" className="flex flex-col gap-1 border-l-3 border-status-ok bg-status-ok-soft p-3 text-sm">
          <p className="font-semibold">
            Usuário {props.codigo.nomeDeUsuario} · código provisório{' '}
            <span className="tabular-nums">{props.codigo.codigo}</span>
          </p>
          <p>Entregue o código ao dono agora: ele aparece só esta vez.</p>
        </div>
      )}
    </div>
  );
}

export function EtapaDosUsuarios(props: {
  readonly implantacao: ImplantacaoDaFazenda;
  readonly codigo: CodigoDoDono | null;
  readonly aoConvidar: (dono: DonoPorEmail) => void;
  readonly aoCriarSemEmail: (dono: DonoSemEmail) => void;
}) {
  const { donos, convidados } = props.implantacao;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[13px] text-muted-foreground">
        O dono entra como admin da fazenda (D-1003). Sem o dono convidado, a fazenda não abre.
      </p>
      {donos.length === 0 ? (
        <p className="flex items-center gap-2 text-sm">
          <SeloDeStatus estado="warning" palavra="Falta" /> Nenhum dono convidado.
        </p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm">
          {donos.map((dono) => (
            <li key={`${dono.nome}-${dono.situacao}`} className="flex items-center gap-2">
              <SeloDeStatus
                estado={dono.situacao === 'ativo' ? 'ok' : 'info'}
                palavra={dono.situacao === 'ativo' ? 'Ativo' : 'Convidado'}
              />
              {dono.nome}
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <ConviteDoDono aoConvidar={props.aoConvidar} />
        <DonoSemEmailNaTela aoCriar={props.aoCriarSemEmail} codigo={props.codigo} />
      </div>
      {convidados.length === 0 ? null : (
        <p className="text-[13px] text-muted-foreground">Na fazenda: {convidados.join(', ')}.</p>
      )}
    </div>
  );
}

const ROTULO_DA_FALTA: Readonly<Record<ImplantacaoDaFazenda['faltas'][number], string>> = {
  retiro: 'Cadastre pelo menos 1 retiro',
  pasto: 'Cadastre os pastos',
  lote: 'Cadastre os lotes',
  lote_sem_cabecas: 'Informe as cabeças de todo lote',
  dono: 'Convide o dono',
};

function dataNoFuso(instante: string, fuso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: fuso }).format(
    new Date(instante),
  );
}

function FazendaAberta(props: { readonly implantacao: ImplantacaoDaFazenda; readonly abertaEm: string }) {
  return (
    <div role="status" className="flex flex-col gap-3 border-l-3 border-status-ok bg-status-ok-soft p-4 text-sm">
      <p className="font-semibold">Fazenda aberta em {dataNoFuso(props.abertaEm, props.implantacao.fuso)}.</p>
      <p>{MENSAGEM_DA_FAZENDA_ABERTA}</p>
      <div>
        <LinkComoBotao para={caminhoNaFazenda(props.implantacao.fazendaId, 'inicio')}>Ir para a fazenda</LinkComoBotao>
      </div>
    </div>
  );
}

export function EtapaDeAbrir(props: {
  readonly implantacao: ImplantacaoDaFazenda;
  readonly abrindo: 'sim' | 'nao';
  readonly aoAbrir: () => void;
}) {
  const { implantacao } = props;
  const [primeiraFalta] = implantacao.faltas;
  return (
    <div className="flex max-w-[560px] flex-col gap-3">
      <ul className="flex flex-col gap-2 text-sm">
        {implantacao.minimo.map((item) => (
          <li key={item.id} className="flex items-center gap-2">
            {item.feito === 'sim' ? <SeloDeStatus estado="ok" palavra="Feito" /> : null}
            {item.feito === 'pulado' ? <SeloDeStatus estado="estimated" palavra="Pulado" /> : null}
            {item.feito === 'nao' ? <SeloDeStatus estado="warning" palavra="Falta" /> : null}
            {item.rotulo}
          </li>
        ))}
      </ul>
      {implantacao.abertura === null ? (
        <>
          <p className="text-[13px] text-muted-foreground">Abrir a fazenda precisa de internet.</p>
          <div>
            <Botao disabled={primeiraFalta !== undefined || props.abrindo === 'sim'} onClick={props.aoAbrir}>
              {props.abrindo === 'sim'
                ? 'Abrindo…'
                : primeiraFalta === undefined
                  ? 'Abrir fazenda'
                  : ROTULO_DA_FALTA[primeiraFalta]}
            </Botao>
          </div>
        </>
      ) : (
        <FazendaAberta implantacao={implantacao} abertaEm={implantacao.abertura.abertaEm} />
      )}
    </div>
  );
}
