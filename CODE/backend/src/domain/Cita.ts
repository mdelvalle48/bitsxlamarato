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

    private id: number;
    private pacient: Pacient;
    private especialista: Especialista;
    private activitat: Activitat;
    private visita: Visita;
    private recursos: Recurs [];
    private dataHoraInici: Date;
    private estat: EstatCita;

    constructor(id: number, pacient: Pacient, especialista: Especialista, activitat: Activitat,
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
}