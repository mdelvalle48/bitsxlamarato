import { Activitat } from "./Activitat";
import { ActivitatVisita } from "./ActivitatVisitat";
import { Requisit } from "./Requisit";

export class Visita {

    private id: number;
    private name: string;
    private descripcio: string;
    private activitatsAssociades: ActivitatVisita [];
    private requisits: Requisit [];
    private diaMin: number;
    private diaMax: number;

    constructor(id: number, name: string, descripcio: string, activitatsAssociades: ActivitatVisita [], requisits: Requisit [],  diaMin: number, diaMax: number){
        this.id = id;
        this.name = name;
        this.descripcio = descripcio;
        this.activitatsAssociades = activitatsAssociades;
        this.requisits = requisits;
        this.diaMin = diaMin;
        this.diaMax = diaMax;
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

    public getActivitatsAssociades(): ActivitatVisita[] {
        return this.activitatsAssociades;
    }

    public getRequisits(): Requisit [] {
        return this.requisits;
    }

    public getDiaMin(): number {
        return this.diaMin;
    }

    public getDiaMax(): number {
        return this.diaMax;
    }
}