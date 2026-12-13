import { Activitat } from "./Activitat";
import { TipusRequisit } from "./TipusRequisit";

export class Requisit {

    private activitatOrigen: Activitat;
    private activitatDesti: Activitat;
    private tipus: TipusRequisit;

    constructor(
        activitatOrigen: Activitat,
        activitatDesti: Activitat,
        tipus: TipusRequisit
    ) {
        this.activitatOrigen = activitatOrigen;
        this.activitatDesti = activitatDesti;
        this.tipus = tipus;
    }

    public getActivitatOrigen(): Activitat {
        return this.activitatOrigen;
    }

    public getActivitatDesti(): Activitat {
        return this.activitatDesti;
    }

    public getTipus(): TipusRequisit {
        return this.tipus;
    }
}