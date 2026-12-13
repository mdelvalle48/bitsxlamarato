import { Usuari } from "./Usuari";
import { Protocol } from "./Protocol";

export class Pacient extends Usuari {
    
    private numHistorial: string;
    private protocol: Protocol;
    private acceptaTau: boolean;
    private elegibleTau: boolean;

    constructor(id: number, name: string, email: string, numHistorial: string, protocol: Protocol){
        super(id, name, email);
        this.numHistorial = numHistorial;
        this.protocol = protocol;
    }

    public getNumHistorial(): string {
        return this.numHistorial;
    }

    public getProtocol(): Protocol {
        return this.protocol;
    }

    public getAcceptaTau(): boolean {
        return this.acceptaTau;
    }

    public getElegibleTau(): boolean {
        return this.elegibleTau;
    }
}