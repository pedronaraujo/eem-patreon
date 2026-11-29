# Land of Eem — Conteúdo do Patreon (PT-BR)

Módulo de Foundry VTT (v14) para o sistema **Land of Eem (Unofficial)** 2.2+. Uso privado da mesa: o material vem do Patreon de Land of Eem e do Livro Básico em português, comprados pelo grupo. Não distribua.

## O que tem

- **Classes**: Witch, Wizard, Unicorn e Tycoon (Patreon) e as 6 do Livro Básico (Bardo, Cavaleiro Errante, Gnomo, Malandro, Masmorreiro, Parça Leal), com todos os Benefícios e as Habilidades dos Níveis 1 a 10.
- **Povos**: 30 povos novos do Patreon e os 16 do Livro Básico, com Benefícios e Peculiaridades. Unicorn e Gnomo são Classe e Povo ao mesmo tempo.
- **Terras Natais**: as 8 do Livro Básico, Grimly Wood, Shrym e Thalatos.
- **Profissões**: as 56 Profissões (168 Habilidades), com as regras.
- **Tabelas**: Bênçãos, Receitas Alquímicas, palavras rúnicas do Wizard e as tabelas de História (Biografia, Ideais, Defeitos, Missão Pessoal, Relacionamentos) de cada Classe.
- **Diários** de cada Classe, dos Povos, das Terras Natais e das Profissões.
- **Adversários**: os 26 do Under Mucklands Adversaries e os de Heroes and Fiends, com ataques, Condições clicáveis e tokens.
- **Cenários e Aventuras** (diários com tabelas roláveis):
  - **Under Mucklands** e **Fungal Jungle**: assentamentos, locais, pontos de interesse, zonas, masmorras e covis do gazetteer, com as tabelas de encontros e descobertas.
  - **Pontos de Interesse do Patreon**: The Peregrine Shipwreck, Raldar's Reliquary e Undertower of the Fallen Fang, com os mapas numerados do Mestre.
  - **Pungeon Quest**: a aventura completa, com os trocadilhos explicados em português, as 20 Criaturas, os 12 Enigmas, os PNJs prisioneiros, os itens mágicos e o confronto com o Punderlord.
  - **Gerador de Covis**: nomes, motivos, salas, armadilhas e chefes.
- **Mapas e Cenas**: o mapa hexagonal do Underlands (com e sem a Fungal Jungle) e os mapas em branco dos 3 Pontos de Interesse, prontos para importar como Cenas.

O que vem do Livro Básico usa a tradução oficial em português (classes, povos, habilidades, terras natais, lugares e adversários). Os nomes que só existem no Patreon ficam no original em inglês, porque ainda não têm tradução oficial.

## Ficha ilustrada

Ficha de personagem opcional em pergaminho, no estilo do livro: retrato, barra de Coragem com Perder e Curar, Dado de Pavor, Bloqueio, Defesa e Ataque desenhados, Pontos de Missão em moedas, condições com os ícones do sistema e as Habilidades, Benefícios e Peculiaridades em cartas com o botão **Usar** e os marcadores de uso. Para ativar, abra a ficha do personagem, clique no ícone de configuração da ficha no topo da janela e escolha **Ficha ilustrada (Eem)**. A chave de edição do sistema continua no canto das abas. Cada Habilidade, Benefício, Peculiaridade, Profissão e equipamento (deste módulo e do sistema) tem um ícone desenhado em vetor no mesmo estilo, em `assets/icones` (221 desenhos, ligados pelo nome em `data/icones.json`; gerados por `tools/icones/gerar.py` e `tools/icones/aplicar.py`). A faixa do acampamento no rodapé é arte original feita para esta mesa. Fontes Alegreya (SIL Open Font License, `assets/fontes/OFL.txt`).

**Adversários** também têm uma ficha ilustrada opcional (mesmo caminho: configuração da ficha → **Ficha ilustrada (Eem)**). Ela mostra o retrato, a faixa do tipo (Criatura, Bicho, Rastejante, Herói, Demônio), a Classe em losangos, Nível, Negociar ou Domar, palavras-chave clicáveis, Coragem com Perder, Curar e Rolar, e Ataque, Dado de Pavor e Brio com botão de rolagem. A descrição no formato do Bestiário (`eem-bestiario-ptbr`) é separada em abas: **Combate** (Habilidades em cartas com ícone, frequência, botões **Atacar** e **Ao chat**, mais Vulnerabilidades e Combate), **Social** (Social, Vitória, Derrota) e **Sobre** (história e Manufatura). Nos textos de Habilidade, os dados (ex.: 1d4+1) viram botões de rolagem e as condições em MAIÚSCULAS aplicam a condição nos alvos marcados (sem alvo, mostram a regra no chat). Habilidades marcadas para outra Classe (ex.: "(B, Cm)" num Capanga) aparecem apagadas. A aba **Texto** é o editor da descrição do sistema.

## Ferramentas

- **Criação de Personagem**: um personagem novo, sem classe, está no nível 0; o botão **Subir de Nível** da ficha ("Subir para o Nível 1") abre a criação. Passo a passo: Classe, Povo (bônus, penalidade, Benefícios e Peculiaridade), Atributos (+2/+1/0/–1 e os ajustes de Perícia), Terra Natal (2 Proficiências, equipamento e 2 itens Mundanos aleatórios), Benefícios da Classe (com a troca por Profissão), História (rolar ou escolher) e Resumo.
- **Subir de Nível**: botão com a seta no cabeçalho da ficha. Desconta o XP, traz as duas Habilidades do novo Nível (uma pode virar Profissão) e pede qual Habilidade Aprimorar. As que não estão Aprimoradas saem da ficha. No Nível 10, compra Habilidades extras por 40 XP.
- **Usar**: cada Habilidade, Benefício e Profissão com automação ganha o botão **Usar** e marcadores de uso na ficha. O cartão no chat rola o Teste (com Vantagem, Desvantagem ou Perícia Superior), mostra o resultado e traz botões para rolar cura e Pavor, aplicar nos alvos, pôr ou curar Condições, aplicar efeitos temporários e rolar nas tabelas. Usos "Uma vez por sessão" esgotados podem ser repetidos gastando 1 Ponto de Missão.
- **Ferramentas do Mestre**: botão do chapéu de mago na barra de tokens (ou a macro). Inicia uma nova sessão (zera os usos e lista as habilidades de início de sessão) e rola Bênçãos, Receitas Alquímicas, Feitiços, Maldições, Mutações, itens Mundanos, PNJs e o Intruso Errante. Feitiços, Maldições e Mutações vêm do Bestiário PT-BR, se estiver no mundo.
- **Gerar Covil** (no painel do Mestre): pergunta o número de salas e manda para o Mestre, no chat, um covil completo com nome, motivo, o conteúdo de cada sala, armadilhas e o Chefe.
- **Pungeon: Nova Sala** e **Pungeon: Chaves** (no painel do Mestre): rolam cada sala, contam as Chaves do grupo, sorteiam Criaturas e Enigmas sem repetir e gastam Chaves em PNJs, itens mágicos, avanço ou no Punderlord. O Nível de Punição (5, 7 ou 10 Chaves) fica nas configurações do módulo.
- Usos de Combate voltam ao começar e ao terminar um Combate. Efeitos temporários de Combate somem no fim.

## Instalação

1. No Foundry, em **Add-on Modules → Install Module**, cole no campo **Manifest URL**:
   `https://raw.githubusercontent.com/pedronaraujo/eem-patreon/main/module.json`
2. Ative o módulo no mundo.
3. Depois de instalar, o repositório pode voltar a ser privado.

## Para desenvolver

```
python3 tools/build.py              # dados/**.yaml → packs/_source e data/criacao.json
cd tools && npm install && cd ..
node tools/compile-packs.mjs        # packs/_source → packs (LevelDB)
python3 tools/extrair_arte.py <pasta-dos-pdfs>   # arte das classes e povos
```

Os textos ficam em `dados/` (YAML). Cada item tem um bloco `auto` que descreve a automação (uso, teste, rolagens, condições, efeitos, tabelas). Itens sem `auto` recebem uma automação inferida do texto.

## Itens Mágicos

O compêndio **Patreon: Itens Mágicos** traz os 400 itens do Magic Item Compendium (nomes no original, propriedades e histórias em português), em pastas por tipo, com Espaços, Dado de Uso e tipo de traço do sistema. Na pasta de tabelas **Itens Mágicos** estão a tabela 1d400 e uma tabela por tipo (1dN).

No Painel do Mestre, **Sortear Item Mágico** abre a interface de sorteio: escolha qualquer tipo (1d4 para a centena e 1d100 para o item) ou um tipo específico, inclua ou não os amaldiçoados e a quantidade. Cada resultado pode ir para o chat, ser entregue a um PJ, ser aberto ou rolado de novo. A aba Catálogo permite procurar por nome ou efeito. Pela API: `EemPatreon.abrirItensMagicos()` e `EemPatreon.sortearItemMagico({ tipo, amaldicoados })`.
