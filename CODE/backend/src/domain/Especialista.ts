import { Usuari } from "./Usuari";

export class Especialista extends Usuari {

    private especialistaDe: TipusActivitat;
    
    constructor(id: number, name: string, email: string, especialistaDe: TipusActivitat){
        super(id, name, email);
        this.especialistaDe = especialistaDe;
    }
}