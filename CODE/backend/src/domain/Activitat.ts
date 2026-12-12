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

    //getters i setters
}