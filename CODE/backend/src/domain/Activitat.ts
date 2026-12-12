export abstract class Activitat {

    private id: number;
    private name: string;
    private descripcio: string;
    private durada: number;
    private tipus: TipusActivitat;
    private obligatori: boolean;

    constructor(id: number, name: string, descripcio: string, durada: number, tipus:TipusActivitat, obligatori: boolean){
        this.id = id;
        this.name = name;
        this.descripcio = descripcio;
        this.durada = durada;
        this.tipus = tipus;
        this.obligatori = obligatori;
    }

    //getters i setters
}