import { Usuari } from "./Usuari";
import { TipusActivitat } from "./TipusActivitats";

export class Especialista extends Usuari {

    private especialistaDe: TipusActivitat;
    private idRecurs: string;
    
    constructor(id: number, name: string, email: string, especialistaDe: TipusActivitat, idRecurs: string){
        super(id, name, email);
        this.especialistaDe = especialistaDe;
        this.idRecurs = idRecurs;
    }
}