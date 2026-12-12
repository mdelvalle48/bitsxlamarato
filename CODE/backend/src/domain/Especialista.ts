import { Usuari } from "./Usuari";
import { TipusActivitat } from "./TipusActivitats";
import { Recurs } from "./Recurs";

export class Especialista extends Usuari {

    private especialistaDe: TipusActivitat;
    private recurs: Recurs;
    
    constructor(id: number, name: string, email: string, especialistaDe: TipusActivitat, recurs: Recurs){
        super(id, name, email);
        this.especialistaDe = especialistaDe;
        this.recurs = recurs;
    }

    private getEspecialistaDe(): TipusActivitat {
        return this.especialistaDe;
    }

    private getIdRecurs(): Recurs {
        return this.recurs;
    }
}