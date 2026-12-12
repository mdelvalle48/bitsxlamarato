import { TipusRecurs } from "./TipusRecurs";

export class Recurs {

    private id: string;
    private name: string;
    private tipus: TipusRecurs;
    private edifici: number;
    
    constructor(id: string, name: string, tipus: TipusRecurs, edifici: number, ocupat: boolean){
        this.id = id;
        this.name = name;
        this.tipus = tipus;
        this.edifici = edifici;

    }

    public getId(): string {
        return this.id;
    }

    public getName(): string {
        return this.name;
    }

    public getTipus(): TipusRecurs {
        return this.tipus;
    }

    public getEdifici(): number {
        return this.edifici;
    }
}