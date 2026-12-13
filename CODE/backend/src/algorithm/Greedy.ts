import { Pacient } from "../domain/Pacient";
import { Especialista } from "../domain/Especialista";
import { Recurs } from "../domain/Recurs";
import { Cita } from "../domain/Cita";
import { GestorDisponibilitats } from "../disponibilitat/GestorDisponibilitats";
import { disponibilitatPactient as DisponibilitatPacient } from "../disponibilitat/DisponibilitatPacient";
import { TascaPendent } from "./TipusPlanificacio";

export class Greedy {
    private pacients: Pacient[];
    private especialistes: Especialista[];
    private recursos: Recurs[];
    private gestor: GestorDisponibilitats;
    private disponibilitatsPacients: DisponibilitatPacient[];
    private cites: Cita[];
    private pendents: TascaPendent[];

    constructor(
        pacients: Pacient[],
        especialistes: Especialista[],
        recursos: Recurs[],
        gestor: GestorDisponibilitats,
        disponibilitatsPacients: DisponibilitatPacient[],
        cites: Cita[] = [],
        pendents: TascaPendent[] = []
    ) {
        this.pacients = pacients;
        this.especialistes = especialistes;
        this.recursos = recursos;
        this.gestor = gestor;
        this.disponibilitatsPacients = disponibilitatsPacients;
        this.cites = cites;
        this.pendents = pendents;
    }

    public getPacients(): Pacient[] {
        return this.pacients;
    }

    public getEspecialistes(): Especialista[] {
        return this.especialistes;
    }

    public getRecursos(): Recurs[] {
        return this.recursos;
    }

    public getGestor(): GestorDisponibilitats {
        return this.gestor;
    }

    public getDisponibilitatsPacients(): DisponibilitatPacient[] {
        return this.disponibilitatsPacients;
    }

    public getCites(): Cita[] {
        return this.cites;
    }

    public getPendents(): TascaPendent[] {
        return this.pendents;
    }
}