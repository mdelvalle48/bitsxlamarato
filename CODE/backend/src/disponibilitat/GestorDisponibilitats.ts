import { FranjaHoraria } from "./FranjaHoraria";

export class GestorDisponibilitats {

    private disponibilitats: Map<string, FranjaHoraria[]>;

    constructor() {
        this.disponibilitats = new Map();
    }

        
    obtenirFranges(id: string): FranjaHoraria[]{
        //return FranjaHoraria[];
    }

    estaDisponible(id: string, inici: Date, fi: Date): boolean{
        return true;
    }


    afegirFranja(id: string, franja: FranjaHoraria): void{

    }

    eliminarFranja(id: string, franja: FranjaHoraria): void{

    }



}