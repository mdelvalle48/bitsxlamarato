import { Pacient } from "./Pacient";
import { Especialista } from "./Especialista";
import { Eina } from "./Eina";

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
}

export abstract class Cita {

    private id: number;
    private pacient: Pacient;
    private especialista: Especialista;
    private eina: Eina;
    private dataHoraInici: DataHora;
    private durada: number;

    constructor(id: number, pacient: Pacient, especialista: Especialista, eina: Eina, dataHoraInici: DataHora, durada: number){
        this.id = id;
        this.pacient = pacient;
        this.especialista = especialista;
        this.eina = eina;
        this.dataHoraInici = dataHoraInici;
        this.durada = durada;
    }
}