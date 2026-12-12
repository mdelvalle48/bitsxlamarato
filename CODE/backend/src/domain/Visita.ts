import { Activitat } from "./Activitat";

export class Visita {

    private id: number;
    private name: string;
    private descripcio: string;
    private activitatsAssociades: Activitat [];
    private requisits: Requisits [];
    private diaMin: number;
    private diaMax: number;

    constructor(id: number, name: string, descripcio: string, activitatsAssociades: Activitat [], diaMin: number, diaMax: number){
        this.id = id;
        this.name = name;
        this.descripcio = descripcio;
        this.activitatsAssociades = activitatsAssociades;
        this.diaMin = diaMin;
        this.diaMax = diaMax;
    }

    //getters i setters
}