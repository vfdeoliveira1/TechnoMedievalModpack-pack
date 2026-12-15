# TechnoMedieval — como instalar

Modpack para **Minecraft 1.20.1 com Forge 47.4.29**. O pack se atualiza sozinho toda vez que você abre o jogo.

## Instalação no Prism Launcher
1. Instale o [Prism Launcher](https://prismlauncher.org/) e entre com a sua conta Microsoft.
2. **Adicionar instância** → versão **1.20.1** → em *Mod loader* escolha **Forge** **47.4.29** → OK.
3. Baixe o [packwiz-installer-bootstrap.jar](https://github.com/packwiz/packwiz-installer-bootstrap/releases/latest/download/packwiz-installer-bootstrap.jar).
4. Clique com o botão direito na instância → **Pasta** (abre a pasta da instância) → entre em `minecraft` (ou `.minecraft`) e coloque o `.jar` baixado lá dentro.
5. Clique com o botão direito na instância → **Editar** → **Configurações** →
   - Aba **Java**: marque *Memória* e use **6144 MB** no máximo (8192 se tiver 16 GB de RAM ou mais). Use **Java 17**.
   - Aba **Comandos personalizados**: marque a caixa e cole em **Comando de pré-lançamento**:
     ```
     "$INST_JAVA" -jar packwiz-installer-bootstrap.jar https://raw.githubusercontent.com/vfdeoliveira1/TechnoMedievalModpack-pack/main/pack.toml
     ```
6. Feche e clique em **Iniciar**. Na primeira vez ele baixa todos os mods (pode demorar alguns minutos).

## Problemas
- Se o jogo não abrir, mande o arquivo `logs/latest.log` da pasta da instância.
