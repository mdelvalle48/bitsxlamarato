import { Activitat } from "./Activitat";

export class ActivitatVisita {

    constructor(
        private activitat: Activitat,
        private obligatori: boolean,
    ){}

    getActivitat(): Activitat{
        return this.activitat;
    }

    isObligatori(): boolean{
        return this.obligatori;
    }
}