import { Pacient } from "../domain/Pacient";
import { Visita } from "../domain/Visita";
import { Activitat } from "../domain/Activitat";

export class TascaPendent {
    private pacient: Pacient;
    private visita: Visita;
    private activitat: Activitat;
    private obligatoria: boolean;
    private dataMin: Date;
    private dataMax: Date;

    constructor(pacient: Pacient, visita: Visita, activitat: Activitat, obligatoria: boolean, dataMin: Date, dataMax: Date) {
        this.pacient = pacient;
        this.visita = visita;
        this.activitat = activitat;
        this.obligatoria = obligatoria;
        this.dataMin = dataMin;
        this.dataMax = dataMax;
    }

    public getPacient(): Pacient {
        return this.pacient;
    }

    public getVisita(): Visita {
        return this.visita;
    }

    public getActivitat(): Activitat {
        return this.activitat;
    }

    public getObligatoria(): boolean {
        return this.obligatoria;
    }

    public getDataMin(): Date {
        return this.dataMin;
    }

    public getDataMax(): Date {
        return this.dataMax;
    }
}
import { Cita } from "../domain/Cita";
export interface ResultatPlanificacio {
    cites: Cita[];
    noAssignades: { tasca: TascaPendent; motiu: string }[];
    d0Planificats: Map<number, Date>;
    conflictes: string[];
}
