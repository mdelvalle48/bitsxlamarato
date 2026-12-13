import { Usuari } from "./Usuari";
import { Protocol } from "./Protocol";
import { ResultatActivitat } from "./ResultatActivitat";

export class Pacient extends Usuari {
      
    private protocol: Protocol; //protocol al que está assocait. per a la demo només 1, encara que no escali, que per a tal seria Protocol []
    private acceptaTau: boolean;
    private elegibleTau: boolean;

    private historial: ResultatActivitat [];

    constructor(id: number, name: string, email: string, protocol: Protocol,
        acceptaTau: boolean, elegibleTau: boolean, historial: ResultatActivitat []){

        super(id, name, email);
        this.protocol = protocol;
        this.acceptaTau = acceptaTau;
        this.elegibleTau = elegibleTau;
        this.historial = historial;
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