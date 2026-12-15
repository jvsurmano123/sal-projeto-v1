import {
  ehPermissaoPadrao,
  PERMISSOES_DA_FAZENDA,
  PERMISSOES_QUE_O_SOCIO_NAO_PERDE,
  permissoesEfetivas,
  type ExcecaoDePermissao,
  type PerfilDaFazenda,
  type PermissaoDaFazenda,
  type PessoaDaFazenda,
} from '@central/dominio';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDoEnvio, Escolha, Gaveta, Marcador, useEnvio } from '../../comum';
import { ROTULO_DA_PERMISSAO, ROTULO_DO_PERFIL } from '../textos.ts';
import { NovaSenhaProvisoria } from './NovaSenhaProvisoria.tsx';
import { AVISO_DO_ADMIN_DA_FAZENDA } from './PapelNaFazenda.tsx';

const PERFIS: ReadonlyArray<PerfilDaFazenda> = ['admin', 'gerente', 'capataz', 'vaqueiro', 'suplementador', 'leitura'];

type Retiro = { readonly id: string; readonly nome: string };
type Acesso = Pick<PessoaDaFazenda, 'perfil' | 'retiros' | 'excecoes'>;
type Edicao = { readonly acesso: Acesso; readonly aoMudar: (mudanca: Partial<Acesso>) => void };

function alternar(acesso: Acesso, permissao: PermissaoDaFazenda): ReadonlyArray<ExcecaoDePermissao> {
  const outras = acesso.excecoes.filter((excecao) => excecao.permissao !== permissao);
  const ligada = permissoesEfetivas(acesso.perfil, acesso.excecoes).includes(permissao);
  if (ehPermissaoPadrao(acesso.perfil, permissao) !== ligada) return outras;
  return [...outras, { permissao, estado: ligada ? 'desliga' : 'liga' }];
}

function Retiros({ acesso, aoMudar, retiros }: Edicao & { readonly retiros: ReadonlyArray<Retiro> }) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="pb-1 text-sm font-semibold">Retiros</legend>
      {retiros.length === 0 ? <p className="text-sm text-muted-foreground">A fazenda não tem retiros.</p> : null}
      {retiros.map(({ id, nome }) => (
        <Marcador
          key={id}
          rotulo={nome}
          checked={acesso.retiros.includes(id)}
          aoMudar={(marcado) => {
            const outros = acesso.retiros.filter((retiro) => retiro !== id);
            aoMudar({ retiros: marcado ? [...outros, id] : outros });
          }}
        />
      ))}
    </fieldset>
  );
}

const NOTA_DO_SOCIO = 'Sócio do cliente: desligar ver valores, ver PBC ou aprovar não vale para esta pessoa (D-1042).';

function oSocioNaoPerde(permissao: PermissaoDaFazenda) {
  return PERMISSOES_QUE_O_SOCIO_NAO_PERDE.some((imune) => imune === permissao);
}

function Permissoes({ acesso, aoMudar, socio }: Edicao & { readonly socio: boolean }) {
  const efetivas = permissoesEfetivas(acesso.perfil, acesso.excecoes);
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="pb-1 text-sm font-semibold">Permissões</legend>
      {socio ? (
        <p
          role="note"
          className="border-l-3 border-status-info bg-status-info-soft p-3 text-sm leading-5 text-foreground"
        >
          {NOTA_DO_SOCIO}
        </p>
      ) : null}
      {PERMISSOES_DA_FAZENDA.map((permissao) => {
        const excecao = acesso.excecoes.some((candidata) => candidata.permissao === permissao);
        const desligadaNoSocio =
          socio &&
          oSocioNaoPerde(permissao) &&
          acesso.excecoes.some((candidata) => candidata.permissao === permissao && candidata.estado === 'desliga');
        const imune = desligadaNoSocio ? ' · não vale para sócio' : '';
        return (
          <Marcador
            key={permissao}
            rotulo={`${ROTULO_DA_PERMISSAO[permissao]}${excecao ? ' · exceção' : ''}${imune}`}
            checked={efetivas.includes(permissao)}
            aoMudar={() => {
              aoMudar({ excecoes: alternar(acesso, permissao) });
            }}
          />
        );
      })}
    </fieldset>
  );
}

function resumoDoAcesso(acesso: Acesso, retiros: ReadonlyArray<Retiro>) {
  const nomes = retiros.filter(({ id }) => acesso.retiros.includes(id)).map(({ nome }) => nome);
  const total = acesso.excecoes.length;
  const retiro = nomes.length === 0 ? 'Todos os retiros' : `Retiro ${nomes.join(', ')}`;
  if (total === 0) return `${retiro} · padrão do papel`;
  return `${retiro} · padrão do papel + ${total === 1 ? '1 exceção' : `${String(total)} exceções`}`;
}

function mudancaDoPerfil(valor: string, atual: PerfilDaFazenda): Partial<Acesso> {
  const perfil = perfilEscolhido(valor, atual);
  return { perfil, excecoes: [], ...(perfil === 'admin' ? { retiros: [] } : {}) };
}

function perfilEscolhido(valor: string, atual: PerfilDaFazenda) {
  return PERFIS.find((perfil) => perfil === valor) ?? atual;
}

function AvisoDoRegistro() {
  return (
    <p className="bg-secondary p-3 text-sm leading-5 text-muted-foreground">
      Mudanças ficam registradas (quem, quando). Se a Máxima mudar o padrão do papel, só os itens sem exceção
      acompanham.
    </p>
  );
}

type Props = {
  readonly pessoa: PessoaDaFazenda;
  readonly nome: string;
  readonly socio: boolean;
  readonly retiros: ReadonlyArray<Retiro>;
  readonly aoFechar: () => void;
  readonly aoGravar: () => void;
};

export function GavetaDaPessoa({ pessoa, nome, socio, retiros, aoFechar, aoGravar }: Props) {
  const { gestao } = useCasosDeUso();
  const { situacao, enviar } = useEnvio(aoGravar);
  const [acesso, setAcesso] = useState<Acesso>({
    perfil: pessoa.perfil,
    retiros: pessoa.retiros,
    excecoes: pessoa.excecoes,
  });
  const aoMudar = (mudanca: Partial<Acesso>) => {
    setAcesso((anterior) => ({ ...anterior, ...mudanca }));
  };
  const situacaoNova = pessoa.ativo ? 'desativar' : 'reativar';
  return (
    <Gaveta
      titulo={nome}
      aoFechar={aoFechar}
      rodape={
        <>
          <Botao
            variante="secundario"
            onClick={() => {
              enviar(gestao.enviarEquipe, { id: pessoa.id, comando: { tipo: situacaoNova } });
            }}
          >
            {pessoa.ativo ? 'Desativar acesso' : 'Reativar acesso'}
          </Botao>
          <Botao
            carregando={situacao.tipo === 'enviando'}
            onClick={() => {
              enviar(gestao.enviarEquipe, { id: pessoa.id, comando: { tipo: 'ajustar', ...acesso } });
            }}
          >
            Salvar acesso
          </Botao>
        </>
      }
    >
      <p className="text-sm leading-5 text-muted-foreground">{resumoDoAcesso(acesso, retiros)}</p>
      <Escolha
        rotulo="Papel"
        valor={acesso.perfil}
        opcoes={PERFIS.map((perfil) => ({ valor: perfil, rotulo: ROTULO_DO_PERFIL[perfil] }))}
        aoMudar={(valor) => {
          aoMudar(mudancaDoPerfil(valor, acesso.perfil));
        }}
      />
      {acesso.perfil === 'admin' ? (
        <p className="text-sm text-muted-foreground">{AVISO_DO_ADMIN_DA_FAZENDA}</p>
      ) : (
        <Retiros acesso={acesso} aoMudar={aoMudar} retiros={retiros} />
      )}
      <Permissoes acesso={acesso} aoMudar={aoMudar} socio={socio} />
      <NovaSenhaProvisoria pessoa={pessoa} />
      <AvisoDoRegistro />
      <AvisoDoEnvio situacao={situacao} />
    </Gaveta>
  );
}
