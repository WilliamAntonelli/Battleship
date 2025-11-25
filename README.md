# Battleship – Jogo de Batalha Naval Online

Este projeto é uma implementação completa de **Batalha Naval online**, desenvolvida como parte da disciplina INE5646 – Programação para Web (UFSC).  
O sistema foi projetado tanto do ponto de vista do **usuário final**, oferecendo uma experiência moderna e interativa, quanto do **desenvolvedor**, com arquitetura organizada, MVC e comunicação em tempo real.

O jogo inclui **lobby online, sistema de fila, partidas 1x1, vídeo entre jogadores, gravação das partidas, ranking, chat, banimento por votos e modo contra o bot**.

## Funcionalidades Principais

### Cadastro e Login
- Nickname, senha e avatar ou upload de imagem.
- Autenticação JWT.
- Página de perfil editável.

### Modos de Jogo
- **Bot** (oponente automático).
- **Multiplayer online**:
  - Fila de espera (máx. 10 jogadores).
  - Partida entre os dois primeiros.
  - Quem perde vai para o final da fila.
  - Espectadores podem assistir à partida em tempo real.
  - Jogadores vêem apenas jogadas, nunca os navios do adversário.

### Chamada de vídeo entre os Jogadores
- WebRTC para envio de áudio/vídeo.
- Controles independentes de áudio.
- Nome do jogador exibido sobre cada vídeo.

### Gravação de Partidas
- Usa `getDisplayMedia` + `MediaRecorder`.
- Salvamento automático no servidor.
- Página dedicada para assistir replays.

### Lobby
- Chat em tempo real.
- Lista de jogadores online.
- Sistema de banimento por votos (3 votos removem o jogador).
- Ranking baseado em vitórias e data da última vitória.

### Tabuleiro 10×10
- Drag & drop dos navios.
- Rotação com botão direito.
- Feedback visual de acertos e erros.
- Espectadores veem somente tiros, nunca navios.


## Arquitetura

### Front-end
- HTML, CSS, JavaScript puro.
- Reveal.js para apresentação integrada.
- Modo light/dark.
- WebSocket + REST.

### Back-end
- Node.js + Express
- Socket.io
- WebRTC (sinalização pelo servidor)
- Multer para upload
- MediaRecorder API

### Banco de Dados
- MongoDB  
Coleções:
- `users`
- `games`
- `recordings`

### Segurança Implementada
- Tokens JWT para autenticação segura.
- Limpeza e validação de inputs.
- Armazenamento limitado das gravações por 15 dias.
- Controle de votos anti-spam para banimento.
- Tratamento de desconexão limpa no lobby.

## Como Contribuir
- Faça um fork do projeto.
- Crie uma nova branch:
- Realize seus commits:
- Envie para o repositório remoto e abra um Pull Request.

## Autor
- William Salvador Antonelli  
- Desenvolvedor Full Stack – UFSC  
- Projeto realizado para a disciplina INE5646 – Desenvolvimento Web  

## Licença
- Projeto acadêmico sem fins lucrativos.  
- Sinta-se livre para estudar e melhorar.  
## 📂 Estrutura do Projeto

