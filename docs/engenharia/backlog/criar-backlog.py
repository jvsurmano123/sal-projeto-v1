import json
import subprocess
import sys
import tempfile
import time
from pathlib import Path

REPOSITORIO = "jvsurmano123/sal-projeto-v1"
PASTA = Path(__file__).resolve().parent
ARQUIVOS_DE_TAREFAS = ["fase-0.json", "campo.json", "nucleo.json"]
ARQUIVO_DE_NUMEROS = PASTA / "numeros.json"
PAUSA_ENTRE_CRIACOES = 1.5
ROTULO_DE_CAMADA = {
    "dominio": "camada:dominio",
    "aplicacao": "camada:aplicacao",
    "adaptador": "camada:adaptador",
    "tela": "camada:tela",
    "banco": "camada:banco",
    "infra": "camada:infra",
}
NOME_DA_CAMADA = {
    "dominio": "domínio",
    "aplicacao": "aplicação",
    "adaptador": "adaptador",
    "tela": "tela",
    "banco": "banco",
    "infra": "infra",
    "docs": "docs",
}
PRONTO_QUANDO = [
    "Testes cobrem cada critério de aceite, com a decisão no nome do teste (ENG-005, ENG-101)",
    "CI verde (ENG-120)",
    "Checklist de revisão do manual colado e marcado no PR (docs/engenharia/checklist-revisao.md)",
    "Revisão de agente feita (ENG-135)",
    "Aprovação do dono, quando for regra de negócio ou tela (D-736)",
    "Sem comentários no código (ENG-199)",
    "PR com `Closes #N` desta tarefa",
]
EPICO_PRONTO_QUANDO = [
    "Todas as tarefas fechadas",
    "Fluxos testados sem sinal e sincronizando certo, quando houver lançamento (D-509)",
    "Permissões testadas perfil a perfil (D-509)",
    "Toda alteração aparece na auditoria (D-509)",
    "Aceite da diretoria técnica e do dono (D-503, D-508)",
]
NOTA_EM_ONDAS = "Tarefas detalhadas quando chegar a vez (planejamento em ondas, ver `docs/engenharia/backlog-e-tarefas.md`)."


def gh(*argumentos):
    resultado = subprocess.run(["gh", *argumentos], capture_output=True, text=True)
    if resultado.returncode != 0:
        sys.exit(f"gh {' '.join(argumentos)} falhou: {resultado.stderr}")
    return resultado.stdout.strip()


def ler_json(nome):
    return json.loads((PASTA / nome).read_text(encoding="utf-8"))


def issues_existentes():
    saida = gh(
        "issue", "list", "--repo", REPOSITORIO, "--state", "all", "--limit", "1000",
        "--json", "number,title",
    )
    return {issue["title"]: issue["number"] for issue in json.loads(saida)}


def com_arquivo_de_corpo(corpo, acao):
    with tempfile.NamedTemporaryFile("w", suffix=".md", delete=False, encoding="utf-8") as arquivo:
        arquivo.write(corpo)
        caminho = arquivo.name
    try:
        return acao(caminho)
    finally:
        Path(caminho).unlink()


def criar_issue(titulo, corpo, rotulos, marco):
    argumentos = ["issue", "create", "--repo", REPOSITORIO, "--title", titulo, "--milestone", marco]
    for rotulo in rotulos:
        argumentos += ["--label", rotulo]
    url = com_arquivo_de_corpo(corpo, lambda caminho: gh(*argumentos, "--body-file", caminho))
    time.sleep(PAUSA_ENTRE_CRIACOES)
    return int(url.rstrip("/").split("/")[-1])


def editar_corpo(numero, corpo):
    com_arquivo_de_corpo(
        corpo,
        lambda caminho: gh("issue", "edit", str(numero), "--repo", REPOSITORIO, "--body-file", caminho),
    )


def secao(titulo, texto):
    return f"### {titulo}\n\n{texto}\n"


def lista_de_verificacao(itens):
    return "\n".join(f"- [ ] {item}" for item in itens)


def corpo_do_epico(epico, numeros_das_tarefas):
    tarefas = lista_de_verificacao(f"#{numero}" for numero in numeros_das_tarefas) if numeros_das_tarefas else NOTA_EM_ONDAS
    return "\n".join([
        secao("Objetivo", epico["objetivo"]),
        secao("Decisões", epico["decisoes"]),
        secao("Telas", epico["telas"]),
        secao("Fora de escopo", epico["fora_de_escopo"]),
        secao("Tarefas", tarefas),
        secao("Épico pronto quando", lista_de_verificacao(EPICO_PRONTO_QUANDO)),
    ])


def referencia(dependencia, numeros):
    if dependencia.startswith("#"):
        return dependencia
    return f"#{numeros[dependencia]}"


def corpo_da_tarefa(tarefa, numeros):
    dependencias = ", ".join(referencia(item, numeros) for item in tarefa["depende"]) or "nada"
    partes = [
        secao("O que é", tarefa["o_que_e"]),
        secao("Épico", f"#{numeros[tarefa['epico']]}"),
        secao("Decisões e telas", tarefa["decisoes"]),
        secao("Critérios de aceite", lista_de_verificacao(tarefa["criterios"])),
        secao("Camada", NOME_DA_CAMADA[tarefa["camada"]]),
        secao("Depende de", dependencias),
    ]
    if tarefa.get("pendente"):
        partes.append(secao("Decisão pendente", tarefa["pendente"]))
    partes.append(secao("Pronto quando", lista_de_verificacao(PRONTO_QUANDO)))
    return "\n".join(partes)


def rotulos_da_tarefa(tarefa, epico):
    rotulos = ["tarefa", f"area:{epico['area']}"]
    if tarefa["camada"] in ROTULO_DE_CAMADA:
        rotulos.append(ROTULO_DE_CAMADA[tarefa["camada"]])
    if tarefa.get("pendente"):
        rotulos.append("bloqueado")
    elif not tarefa["depende"]:
        rotulos.append("pronto-pra-dev")
    return rotulos


def em_ordem_de_dependencia(tarefas):
    por_chave = {tarefa["chave"]: tarefa for tarefa in tarefas}
    ordenadas, vistas = [], set()

    def visitar(chave):
        if chave in vistas or chave not in por_chave:
            return
        vistas.add(chave)
        for dependencia in por_chave[chave]["depende"]:
            visitar(dependencia)
        ordenadas.append(por_chave[chave])

    for tarefa in tarefas:
        visitar(tarefa["chave"])
    return ordenadas


def principal():
    epicos = ler_json("epicos.json")
    tarefas = [tarefa for nome in ARQUIVOS_DE_TAREFAS for tarefa in ler_json(nome)]
    epico_por_chave = {epico["chave"]: epico for epico in epicos}
    existentes = issues_existentes()
    numeros = {}

    for epico in epicos:
        numero = existentes.get(epico["titulo"])
        if numero is None:
            numero = criar_issue(epico["titulo"], corpo_do_epico(epico, []), ["épico", f"area:{epico['area']}"], epico["marco"])
            print(f"épico #{numero} {epico['titulo']}")
        numeros[epico["chave"]] = numero

    for tarefa in em_ordem_de_dependencia(tarefas):
        numero = existentes.get(tarefa["titulo"])
        epico = epico_por_chave[tarefa["epico"]]
        if numero is None:
            numero = criar_issue(tarefa["titulo"], corpo_da_tarefa(tarefa, numeros), rotulos_da_tarefa(tarefa, epico), epico["marco"])
            print(f"tarefa #{numero} {tarefa['titulo']}")
        numeros[tarefa["chave"]] = numero

    for epico in epicos:
        filhas = [numeros[tarefa["chave"]] for tarefa in tarefas if tarefa["epico"] == epico["chave"]]
        editar_corpo(numeros[epico["chave"]], corpo_do_epico(epico, sorted(filhas)))

    ARQUIVO_DE_NUMEROS.write_text(json.dumps(numeros, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{len(epicos)} épicos e {len(tarefas)} tarefas conferidos; números em {ARQUIVO_DE_NUMEROS.name}")


if __name__ == "__main__":
    principal()
