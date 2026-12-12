import { Pacient } from "./Pacient";
import { Visita } from "./Visita";

export abstract class Protocol {

    private codi: number;
    private name: string;
    private durada: number;
    private pacient: Pacient;
    private visitas: Visita[];

    constructor(
        id: number,
        name: string,
        durada: number,
        pacient: Pacient,
        visitas: Visita[] = []
    ) {
        this.codi = id;
        this.name = name;
        this.durada = durada;
        this.pacient = pacient;
        this.visitas = visitas;
    }

    public getPacient(): Pacient {
        return this.pacient;
    }
    
    public setPacient(pacient: Pacient): void {
        this.pacient = pacient;
    }
    
    public getVisitas(): Visita[] {
        return this.visitas;
    }
    
    public afegirVisita(visita: Visita): void {
        this.visitas.push(visita);
    }
}