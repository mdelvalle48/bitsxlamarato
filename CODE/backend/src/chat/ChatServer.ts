
import WebSocket, { WebSocketServer } from "ws";

class ChatServer {
    private server: WebSocketServer;

    constructor(port: number) {
        this.server = new WebSocketServer({ port });

        this.server.on("connection", (client) => {
            this.handleConnection(client);
        });

        console.log(`Servidor actiu al port ${port}`);
    }

    private handleConnection(client: WebSocket): void {
        if (this.server.clients.size > 2) {
            client.close(1008, "Xat ple");
            return;
        }

        console.log("Client connectat");

        client.on("message", (data) => {
            this.forwardMessage(client, data.toString());
        });

        client.on("close", () => {
            console.log("Client desconnectat");
        });

        client.on("error", console.error);
    }

    private forwardMessage(
        sender: WebSocket,
        message: string
    ): void {
        for (const client of this.server.clients) {
            if (
                client !== sender &&
                client.readyState === WebSocket.OPEN
            ) {
                client.send(message);
            }
        }
    }
}

new ChatServer(8080);
