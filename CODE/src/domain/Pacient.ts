import { Usuari } from "./Usuari";

export class Pacient extends Usuari {
    
    private numHistorial: string;

    constructor(id: number, name: string, email: string, numHistorial: string){
        super(id, name, email);
        this.numHistorial = numHistorial;
    } 

    public getNumHistorial(): string {
        return this.numHistorial;
    }


    
}