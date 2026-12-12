import { Usuari } from "./Usuari";
import { Especialista } from "./Especialista";
import { Recurs } from "./Recurs";
import { TipusActivitat } from "./TipusActivitats";

export class ResponsableDeSeccio extends Usuari {

    private seccio: TipusActivitat;
    private especialistes: Especialista[];
    private recursos: Recurs[];

    constructor(
        id: number,
        name: string,
        email: string,
        seccio: TipusActivitat,
        especialistes: Especialista[] = [],
        recursos: Recurs[] = []
    ) {
        super(id, name, email);
        this.seccio = seccio;
        this.especialistes = especialistes;
        this.recursos = recursos;
    }

    public getSeccio(): TipusActivitat {
        return this.seccio;
    }

    public setSeccio(seccio: TipusActivitat): void {
        this.seccio = seccio;
    }

    public getEspecialistes(): Especialista[] {
        return this.especialistes;
    }

    public afegirEspecialista(especialista: Especialista): void {
        const jaExisteix = this.especialistes.some(
            (e) => e.getId() === especialista.getId()
        );
        if (!jaExisteix) {
            this.especialistes.push(especialista);
        }
    }

    public eliminarEspecialista(especialistaId: number): void {
        this.especialistes = this.especialistes.filter(
            (e) => e.getId() !== especialistaId
        );
    }

    public getRecursos(): Recurs[] {
        return this.recursos;
    }

    public afegirRecurs(recurs: Recurs): void {
        if (!this.recursos.includes(recurs)) {
            this.recursos.push(recurs);
        }
    }

    public eliminarRecurs(recurs: Recurs): void {
        this.recursos = this.recursos.filter((r) => r !== recurs);
    }
}
