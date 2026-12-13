import { Cita } from "./Cita";

export class ResultatActivitat {

    private cita: Cita;
    private descripcio: string;

    constructor(cita: Cita, descripcio: string){
        this.cita = cita;
        this.descripcio = descripcio;
    }

    public getCita(): Cita {
        return this.cita;
    }

    public getDescripcio(): string {
        return this.descripcio;
    }
}