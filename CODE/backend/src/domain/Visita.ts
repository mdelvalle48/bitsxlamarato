import { Activitat } from "./Activitat";

export abstract class Visita {

    private id: number;
    private name: string;
    private descripcio: string;
    private activitatsAssociades: Activitat [];

    constructor(id: number, name: string, descripcio: string, activitatsAssociades: Activitat []){
        this.id = id;
        this.name = name;
        this.descripcio = descripcio;
        this.activitatsAssociades = activitatsAssociades;
    }

    //getters i setters
}