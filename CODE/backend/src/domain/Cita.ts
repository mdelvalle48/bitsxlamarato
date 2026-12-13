import { Pacient } from "./Pacient";
import { Especialista } from "./Especialista";
import { TipusRecurs } from "./TipusRecurs";
import { Activitat } from "./Activitat";
import { Visita } from "./Visita";
import { Recurs } from "./Recurs";
import { EstatCita } from "./EstatCita";

type Hora = {
    hora: number;
    minut: number;
};

type Data = {
    mes: number;
    dia: number;
};

type DataHora = {
    data: Data;
    hora: Hora;
};

export class Cita {

    private readonly id: number;
    private pacient: Pacient;
    private especialista: Especialista | null; //potser no cal un especialista sino una persona implicita del recurs
    private activitat: Activitat;
    private visita: Visita;
    private recursos: Recurs [];
    private dataHoraInici: Date;
    private estat: EstatCita;

    constructor(id: number, pacient: Pacient, especialista: Especialista | null, activitat: Activitat,
        visita: Visita, recursos: Recurs [], dataHoraInici: Date, estat: EstatCita){

        this.id = id;
        this.pacient = pacient;
        this.especialista = especialista;
        this.activitat = activitat;
        this.visita = visita;
        this.estat = estat;
        this.recursos = recursos;
        this.dataHoraInici = dataHoraInici;
    }

        //potser han de private
    public getId(): number {
        return this.id;
    }

    public getPacient(): Pacient {
        return this.pacient;
    }

    public getEspecialista(): Especialista | null {
        return this.especialista;
    }

    public getActivitat(): Activitat {
        return this.activitat;
    }

    public getVisita(): Visita {
        return this.visita;
    }

    public getRecursos(): Recurs[] {
        return this.recursos;
    }

    public getDataHoraInici(): Date {
        return this.dataHoraInici;
    }

    public getEstat(): EstatCita {
        return this.estat;
    }

    setEstat(estat: EstatCita): void{
        this.estat = estat;
    }
    
    public getDataHoraFi(): Date {
        return new Date(
            this.dataHoraInici.getTime() +
            this.activitat.getDurada() * 60000
        );
    }

    public reprogramar( dataHoraInici: Date, recursos: Recurs[], especialista: Especialista | null): void {
        this.dataHoraInici = dataHoraInici;
        this.recursos = recursos;
        this.especialista = especialista;
    }

}