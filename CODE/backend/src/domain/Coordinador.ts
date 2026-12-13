import { Usuari } from "./Usuari";
import { Protocol } from "./Protocol";
import { Pacient } from "./Pacient";

export class Coordinador extends Usuari {

    private pacientsCoordinats: Pacient[];

    constructor(id: number, name: string, email: string, pacientsCoordinats: Pacient []){
        super(id, name, email);
        this.pacientsCoordinats = pacientsCoordinats;
    }

    public getPacientsCoordinats(): Pacient[] {
        return this.pacientsCoordinats;
    }
}