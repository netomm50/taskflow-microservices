# TaskFlow Microservices

Aplicação simples de gerenciamento de tarefas baseada em **arquitetura de microsserviços** com Node.js e Express.

## Serviços
- **API Gateway (`http://localhost:3000`)**: Ponto de entrada único, roteamento para os serviços e interface web de teste.
- **Users Service (`http://localhost:3001`)**: Cadastro, login e validação de usuários.
- **Tasks Service (`http://localhost:3002`)**: CRUD de tarefas com validação de usuário via chamada HTTP ao `users-service`.

## Como rodar (3 terminais)
1. Subir Users Service:
   ```bash
   cd users-service
   npm install
   npm start