import { Pacient } from "./Pacient";
import { Visita } from "./Visita";

export class Protocol {

    private codi: number;
    private name: string;
    private durada: number;
    private visitas: Visita[];

    constructor (id: number, name: string, durada: number, visitas: Visita[] = []) {
        this.codi = id;
        this.name = name;
        this.durada = durada;
        this.visitas = visitas;
    }

    public getCodi(): number {
        return this.codi;
    }

    public getName(): string {
        return this.name;
    }

    public getDurada(): number {
        return this.durada;
    }
    
    public getVisitas(): Visita[] {
        return this.visitas;
    }
    
    public afegirVisita(visita: Visita): void {
        this.visitas.push(visita);
    }
}