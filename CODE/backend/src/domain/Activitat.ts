export abstract class Activitat {

    private id: number;
    private name: string;
    private durada: number;
    private tipus: TipusActivitat;
    private obligatori: boolean;

    constructor(id: number, name:string, durada: number, tipus:TipusActivitat, obligatori: boolean){
        this.id = id;
        this.name = name;
        this.durada = durada;
        this.tipus = tipus;
        this.obligatori = obligatori;
    }

    //getters i setters
}