import {
  ehPermissaoPadrao,
  PERMISSOES_DA_FAZENDA,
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

function Permissoes({ acesso, aoMudar }: Edicao) {
  const efetivas = permissoesEfetivas(acesso.perfil, acesso.excecoes);
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="pb-1 text-sm font-semibold">Permissões</legend>
      {PERMISSOES_DA_FAZENDA.map((permissao) => {
        const excecao = acesso.excecoes.some((candidata) => candidata.permissao === permissao);
        return (
          <Marcador
            key={permissao}
            rotulo={`${ROTULO_DA_PERMISSAO[permissao]}${excecao ? ' · exceção' : ''}`}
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

function perfilEscolhido(valor: string, atual: PerfilDaFazenda) {
  return PERFIS.find((perfil) => perfil === valor) ?? atual;
}

type Props = {
  readonly pessoa: PessoaDaFazenda;
  readonly nome: string;
  readonly retiros: ReadonlyArray<Retiro>;
  readonly aoFechar: () => void;
  readonly aoGravar: () => void;
};

export function GavetaDaPessoa({ pessoa, nome, retiros, aoFechar, aoGravar }: Props) {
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
      <Escolha
        rotulo="Papel"
        valor={acesso.perfil}
        opcoes={PERFIS.map((perfil) => ({ valor: perfil, rotulo: ROTULO_DO_PERFIL[perfil] }))}
        aoMudar={(valor) => {
          aoMudar({ perfil: perfilEscolhido(valor, acesso.perfil), excecoes: [] });
        }}
      />
      <Retiros acesso={acesso} aoMudar={aoMudar} retiros={retiros} />
      <Permissoes acesso={acesso} aoMudar={aoMudar} />
      <AvisoDoEnvio situacao={situacao} />
    </Gaveta>
  );
}
