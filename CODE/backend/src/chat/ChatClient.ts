
import WebSocket from "ws";
import * as readline from "node:readline";

class ChatClient {
    private socket: WebSocket;

    constructor(url: string) {
        this.socket = new WebSocket(url);

        this.socket.on("open", () => {
            console.log("Connectat al xat");

            const terminal = readline.createInterface({
                input: process.stdin,
                output: process.stdout
            });

            terminal.on("line", (message) => {
                this.sendMessage(message);
            });

            terminal.on("close", () => {
                this.socket.close();
            });

            this.socket.on("close", () => {
                terminal.close();
            });
        });

        this.socket.on("message", (data) => {
            this.receiveMessage(data.toString());
        });

        this.socket.on("error", console.error);
    }

    public sendMessage(message: string): void {
        if (this.socket.readyState === WebSocket.OPEN) {
            this.socket.send(message);
        }
    }

    private receiveMessage(message: string): void {
        console.log(`Rebut: ${message}`);
    }
}

new ChatClient(process.argv[2] ?? "ws://localhost:8080");
