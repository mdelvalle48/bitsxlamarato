import { Pacient } from "./Pacient";
import { Especialista } from "./Especialista";
import { Eina } from "./Eina";
import { Activitat } from "./Activitat";
import { Visita } from "./Visita";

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

export abstract class Cita {

    private id: number;
    private pacient: Pacient;
    private especialista: Especialista;
    private activitat: Activitat;
    private visita: Visita;
    private eina: Eina;
    private dataHoraInici: DataHora;
    private durada: number;
    private estat: EstatCita;

    constructor(id: number, pacient: Pacient, especialista: Especialista, activitat: Activitat, visita: Visita, eina: Eina, dataHoraInici: DataHora, durada: number, estat: EstatCita){
        this.id = id;
        this.pacient = pacient;
        this.especialista = especialista;
        this.activitat = activitat;
        this.visita = visita;
        this.estat = estat
        this.eina = eina;
        this.dataHoraInici = dataHoraInici;
        this.durada = durada;
    }
}