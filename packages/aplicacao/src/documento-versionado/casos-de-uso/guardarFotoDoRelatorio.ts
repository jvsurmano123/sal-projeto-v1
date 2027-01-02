import {
  autorizar,
  BYTES_DA_FOTO_NO_RELATORIO,
  falha,
  LADO_DA_FOTO_NO_RELATORIO,
  LADO_MINIMO_DA_FOTO_NO_RELATORIO,
  podeEntregarORelatorio,
  podeEscreverORelatorio,
  podeIrNoRelatorio,
  sucesso,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
  type Visita,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { FotoReduzida, RepositorioDoRelatorioDaVisita } from '../../gestao/portasDoRelatorioDaVisita.ts';
import { dimensaoDoJpeg } from '../dimensaoDoJpeg.ts';
import type { ChaveDaVisitaParaEntrega, CofreDasFotosDoRelatorio } from '../portas.ts';

export type ComandoDeGuardarFotoDoRelatorio = {
  readonly usuario: UsuarioParaAutorizar;
  readonly foto: FotoReduzida;
};

export type ErroDeGuardarFotoDoRelatorio =
  | RecusaNaFazenda
  | FalhaDeConexao
  | { readonly codigo: 'foto_invalida' | 'foto_grande_demais' | 'dimensao_nao_confere' }
  | { readonly codigo: 'registro_nao_encontrado' }
  | { readonly codigo: 'foto_fora_do_relatorio'; readonly fotoId: string };

export type FotoDoRelatorioNoCofre = {
  readonly caminho: string;
  readonly repeticao: 'primeira_vez' | 'ja_guardada';
};

export type DependenciasDeGuardarFotoDoRelatorio = {
  readonly relatorios: Pick<RepositorioDoRelatorioDaVisita, 'lerBase'>;
  readonly cofre: CofreDasFotosDoRelatorio;
};

export function caminhoDaFotoDoRelatorio(
  { fazendaId, visitaId }: ChaveDaVisitaParaEntrega,
  { fotoId }: Pick<FotoReduzida, 'fotoId'>,
): string {
  return `${fazendaId}/${visitaId}/${fotoId}.jpg`;
}

function conferirArquivo({ jpeg, largura, altura }: FotoReduzida): Resultado<null, ErroDeGuardarFotoDoRelatorio> {
  if (jpeg.length > BYTES_DA_FOTO_NO_RELATORIO) return falha({ codigo: 'foto_grande_demais' });
  const real = dimensaoDoJpeg(jpeg);
  if (real === null) return falha({ codigo: 'foto_invalida' });
  const maior = Math.max(real.largura, real.altura);
  const cabe = maior >= LADO_MINIMO_DA_FOTO_NO_RELATORIO && maior <= LADO_DA_FOTO_NO_RELATORIO;
  const confere = real.largura === largura && real.altura === altura;
  return cabe && confere ? sucesso(null) : falha({ codigo: 'dimensao_nao_confere' });
}

function podePrepararAFoto(usuario: UsuarioParaAutorizar, visita: Visita): Resultado<null, RecusaNaFazenda> {
  const entrega = podeEntregarORelatorio(usuario, visita.fazendaId);
  return entrega.ok ? entrega : podeEscreverORelatorio(usuario, visita);
}

async function conferirDono(
  { relatorios }: DependenciasDeGuardarFotoDoRelatorio,
  { usuario, foto }: ComandoDeGuardarFotoDoRelatorio,
): Promise<Resultado<null, ErroDeGuardarFotoDoRelatorio>> {
  const { fazendaId, visitaId, fotoId } = foto;
  const base = await relatorios.lerBase(visitaId);
  if (!base.ok) return base;
  const { visita, fotos } = base.valor;
  if (visita?.fazendaId !== fazendaId) return falha({ codigo: 'registro_nao_encontrado' });
  const permitido = podePrepararAFoto(usuario, visita);
  if (!permitido.ok) return permitido;
  const daVisita = fotos.some((guardada) => guardada.id === fotoId && podeIrNoRelatorio(guardada));
  return daVisita ? sucesso(null) : falha({ codigo: 'foto_fora_do_relatorio', fotoId });
}

export function criarGuardarFotoDoRelatorio(dependencias: DependenciasDeGuardarFotoDoRelatorio) {
  return async (
    comando: ComandoDeGuardarFotoDoRelatorio,
  ): Promise<Resultado<FotoDoRelatorioNoCofre, ErroDeGuardarFotoDoRelatorio>> => {
    const { usuario, foto } = comando;
    const daMaxima = autorizar(usuario, { tipo: 'visitar_fazenda' }, { id: foto.fazendaId });
    if (!daMaxima.ok) return daMaxima;
    const arquivo = conferirArquivo(foto);
    if (!arquivo.ok) return arquivo;
    const dono = await conferirDono(dependencias, comando);
    if (!dono.ok) return dono;
    const caminho = caminhoDaFotoDoRelatorio(foto, foto);
    const guardada = await dependencias.cofre.guardar(caminho, foto.jpeg);
    return guardada.ok ? sucesso({ caminho, repeticao: guardada.valor }) : guardada;
  };
}
