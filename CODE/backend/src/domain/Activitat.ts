import { TipusRecurs } from "./TipusRecurs";
import { TipusActivitat } from "./TipusActivitats";

export class Activitat {

    private id: number;
    private name: string;
    private descripcio: string;
    private durada: number;
    private descansPosterior: number;
    private tipus: TipusActivitat;
    private recursosNecessaris: TipusRecurs [];
    private diesEsperaResultats: number;

    constructor(id: number, name: string, descripcio: string, durada: number, descansPosterior: number,
        tipus:TipusActivitat, recursosNecessaris: TipusRecurs [], diesEsperaResultats: number){

        this.id = id;
        this.name = name;
        this.descripcio = descripcio;
        this.durada = durada;
        this.descansPosterior = descansPosterior;
        this.tipus = tipus;
        this.recursosNecessaris = recursosNecessaris;
        this.diesEsperaResultats = diesEsperaResultats;
    }

    public getId(): number {
        return this.id;
    }

    public getName(): string {
        return this.name;
    }

    public getDescripcio(): string {
        return this.descripcio;
    }

    public getDurada(): number {
        return this.durada;
    }

    public getDescansPosterior(): number {
        return this.descansPosterior;
    }

    public getTipus(): TipusActivitat {
        return this.tipus;
    }

    public getRecursosNecessaris(): TipusRecurs[] {
        return this.recursosNecessaris;
    }

    public getDiesEsperaResultats(): number {
        return this.diesEsperaResultats;
    }
}