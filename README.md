# Land of Eem — Conteúdo do Patreon (PT-BR)

Módulo de Foundry VTT (v14) para o sistema **Land of Eem (Unofficial)** 2.2+. Uso privado da mesa: o material vem do Patreon de Land of Eem e do Livro Básico em português, comprados pelo grupo. Não distribua.

## O que tem

- **Classes**: Bruxa, Mago, Unicórnio, Magnata e Forasteiro (Patreon) e as 6 do Livro Básico (Bardo, Cavaleiro Errante, Gnomo, Malandro, Masmorreiro, Parça Leal), com todos os Benefícios e as Habilidades dos Níveis 1 a 10.
- **Classe Dupla**: Estudante da Academia de Masmorreiros, que acompanha qualquer Classe principal e troca uma das duas Habilidades de cada Nível.
- **Povos**: 30 povos novos do Patreon e os 16 do Livro Básico, com Benefícios e Peculiaridades. Unicórnio e Gnomo são Classe e Povo ao mesmo tempo.
- **Terras Natais**: as 8 do Livro Básico, Bosque Grimly, Shrym e Thalatos.
- **Profissões**: as 56 Profissões (168 Habilidades), com as regras.
- **Tabelas**: Bênçãos, Receitas Alquímicas, palavras rúnicas do Mago e as tabelas de História (Biografia, Ideais, Defeitos, Missão Pessoal, Relacionamentos) de cada Classe.
- **Diários** de cada Classe, dos Povos, das Terras Natais e das Profissões.
- **Adversários**: os 26 das Subterras Cacas (Under Mucklands Adversaries) e os de Heróis e Vilões (Heroes and Fiends), com ataques, Condições clicáveis e tokens.
- **Cenários e Aventuras** (diários com tabelas roláveis):
  - **Subterras Cacas** (Under Mucklands) e **Selva Fungal** (Fungal Jungle): assentamentos, locais, pontos de interesse, zonas, masmorras e covis do gazetteer, com as tabelas de encontros e descobertas.
  - **Pontos de Interesse do Patreon**: O Naufrágio do Peregrino, Relicário de Raldar e Subtorre da Presa Caída, com os mapas numerados do Mestre.
  - **A Busca da Trocadilmorra** (Pungeon Quest): a aventura completa, com os trocadilhos explicados em português, as 20 Criaturas, os 12 Enigmas, os PNJs prisioneiros, os itens mágicos e o confronto com o Lorde Trocadilho.
  - **Gerador de Covis**: nomes, motivos, salas, armadilhas e chefes.
- **Mapas e Cenas**: o mapa hexagonal das Subterras (com e sem a Selva Fungal) e os mapas em branco dos 3 Pontos de Interesse, prontos para importar como Cenas.

O que vem do Livro Básico usa a tradução oficial em português (classes, povos, habilidades, terras natais, lugares e adversários). Os nomes que só existem no Patreon ainda não têm tradução oficial: a tradução deles é deste módulo, e o nome em inglês fica guardado em cada item (`nome_en`). Os textos desenhados dentro das imagens dos mapas continuam em inglês.

## Ficha ilustrada

A ficha ilustrada de personagens e adversários é um módulo separado, [eem-ficha-personalizada](https://github.com/pedronaraujo/eem-ficha-personalizada). Com os dois ativos, as cartas da ficha ganham o botão **Usar**, os marcadores de uso e o botão Subir de Nível deste módulo. Os ícones desenhados ficam em `assets/icones` (gerados por `tools/icones/gerar.py`; `tools/icones/aplicar.py` grava o mapa nome → ícone no módulo da ficha).


## Ferramentas

- **Criação de Personagem**: um personagem novo, sem classe, está no nível 0; o botão **Subir de Nível** da ficha ("Subir para o Nível 1") abre a criação. Passo a passo: Classe, Povo (bônus, penalidade, Benefícios e Peculiaridade), Atributos (+2/+1/0/–1 e os ajustes de Perícia), Terra Natal (2 Proficiências, equipamento e 2 itens Mundanos aleatórios), Benefícios da Classe (com a troca por Profissão e a Classe Dupla opcional, marcada no passo Classe), História (rolar ou escolher) e Resumo.
- **Subir de Nível**: botão com a seta no cabeçalho da ficha. Desconta o XP, traz as duas Habilidades do novo Nível (uma pode virar Profissão; com Classe Dupla, uma dá lugar à Habilidade dela) e pede qual Habilidade Aprimorar. As que não estão Aprimoradas saem da ficha. No Nível 10, compra Habilidades extras por 40 XP.
- **Usar**: cada Habilidade, Benefício e Profissão com automação ganha o botão **Usar** e marcadores de uso na ficha. O cartão no chat rola o Teste (com Vantagem, Desvantagem ou Perícia Superior), mostra o resultado e traz botões para rolar cura e Pavor, aplicar nos alvos, pôr ou curar Condições, aplicar efeitos temporários e rolar nas tabelas. Usos "Uma vez por sessão" esgotados podem ser repetidos gastando 1 Ponto de Missão.
- **Ferramentas do Mestre**: botão do chapéu de mago na barra de tokens (ou a macro). Inicia uma nova sessão (zera os usos e lista as habilidades de início de sessão) e rola Bênçãos, Receitas Alquímicas, Feitiços, Maldições, Mutações, itens Mundanos, PNJs e o Intruso Errante. Feitiços, Maldições e Mutações vêm do Bestiário PT-BR, se estiver no mundo.
- **Gerar Covil** (no painel do Mestre): pergunta o número de salas e manda para o Mestre, no chat, um covil completo com nome, motivo, o conteúdo de cada sala, armadilhas e o Chefe.
- **Trocadilmorra: Nova Sala** e **Trocadilmorra: Chaves** (no painel do Mestre): rolam cada sala, contam as Chaves do grupo, sorteiam Criaturas e Enigmas sem repetir e gastam Chaves em PNJs, itens mágicos, avanço ou no Lorde Trocadilho. O Nível de Punição (5, 7 ou 10 Chaves) fica nas configurações do módulo.
- Usos de Combate voltam ao começar e ao terminar um Combate. Efeitos temporários de Combate somem no fim.

## Aparência

As janelas e os cartões do chat seguem o mesmo desenho dos outros módulos de Eem: capa de tecido costurada, fitas marcadoras como abas e páginas de papel. O que tem contorno escuro com base grossa é clicável. No chat, cada Teste mostra a régua do d12 com a faixa que saiu. A base fica em `styles/eem-livro.css`, igual em todos os módulos; o que é só deste fica em `styles/eem-patreon.css`.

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

O compêndio **Patreon: Itens Mágicos** traz os 400 itens do Magic Item Compendium (nomes, propriedades e histórias em português), em pastas por tipo, com Espaços, Dado de Uso e tipo de traço do sistema. Na pasta de tabelas **Itens Mágicos** estão a tabela 1d400 e uma tabela por tipo (1dN).

No Painel do Mestre, **Itens Mágicos** abre a janela de sorteio e catálogo: escolha qualquer tipo (1d4 para a centena e 1d100 para o item) ou um tipo específico, inclua ou não os amaldiçoados e a quantidade. Cada resultado pode ir para o chat, ser entregue a um PJ, ser aberto ou rolado de novo. A aba Catálogo permite procurar por nome ou efeito. Pela API: `EemPatreon.abrirItensMagicos()` e `EemPatreon.sortearItemMagico({ tipo, amaldicoados })`.
