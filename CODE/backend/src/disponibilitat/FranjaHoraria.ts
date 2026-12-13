import { Usuari } from "../domain/Usuari";

/**
 * Representa una franja horària amb un instant d'inici, un de fi
 * i la llista d'usuaris associats (disponibles o participants) en aquest interval.
 */
export class FranjaHoraria {

    private readonly inici: Date;
    private readonly fi: Date;
    private usuaris: Usuari[];

    constructor(inici: Date, fi: Date, usuaris: Usuari[] = []) {
        if (Number.isNaN(inici.getTime()) || Number.isNaN(fi.getTime())) {
            throw new Error("Les dates d'inici i fi de la franja horària han de ser vàlides.");
        }
        if (inici.getTime() >= fi.getTime()) {
            throw new Error("La data d'inici ha de ser estrictament anterior a la data de fi.");
        }

        this.inici = new Date(inici.getTime());
        this.fi = new Date(fi.getTime());
        this.usuaris = [];

        for (const usuari of usuaris) {
            this.afegirUsuari(usuari);
        }
    }

    public getInici(): Date {
        return new Date(this.inici.getTime());
    }

    public getFi(): Date {
        return new Date(this.fi.getTime());
    }

    public getUsuaris(): Usuari[] {
        return [...this.usuaris];
    }

    public getDuradaMinuts(): number {
        return (this.fi.getTime() - this.inici.getTime()) / 60000;
    }

    public afegirUsuari(usuari: Usuari): void {
        if (!this.conteUsuari(usuari.getId())) {
            this.usuaris.push(usuari);
        }
    }

    public eliminarUsuari(usuariId: number): void {
        this.usuaris = this.usuaris.filter((u) => u.getId() !== usuariId);
    }

    public conteUsuari(usuariId: number): boolean {
        return this.usuaris.some((u) => u.getId() === usuariId);
    }

    public teSolapament(altra: FranjaHoraria): boolean {
        return this.inici.getTime() < altra.fi.getTime() && altra.inici.getTime() < this.fi.getTime();
    }

    public esAdjacentOSeSolapa(altra: FranjaHoraria): boolean {
        return this.inici.getTime() <= altra.fi.getTime() && altra.inici.getTime() <= this.fi.getTime();
    }

    public conteInterval(inici: Date, fi: Date): boolean {
        if (inici.getTime() >= fi.getTime()) {
            return false;
        }
        return this.inici.getTime() <= inici.getTime() && fi.getTime() <= this.fi.getTime();
    }

    /**
     * Retorna la franja horària intersecció entre aquesta franja i una altra,
     * combinant els usuaris d'ambdues franges sense duplicats.
     * Retorna null si no hi ha intersecció amb durada estrictament positiva.
     */
    public interseccio(altra: FranjaHoraria): FranjaHoraria | null {
        const maxInici = Math.max(this.inici.getTime(), altra.inici.getTime());
        const minFi = Math.min(this.fi.getTime(), altra.fi.getTime());

        if (maxInici >= minFi) {
            return null;
        }

        return new FranjaHoraria(
            new Date(maxInici),
            new Date(minFi),
            [...this.usuaris, ...altra.usuaris]
        );
    }

    /**
     * Fusiona dues franges horàries solapades o adjacents en una única franja.
     */
    public fusionar(altra: FranjaHoraria): FranjaHoraria {
        if (!this.esAdjacentOSeSolapa(altra)) {
            throw new Error("No es poden fusionar dues franges horàries disjuntes.");
        }

        const minInici = Math.min(this.inici.getTime(), altra.inici.getTime());
        const maxFi = Math.max(this.fi.getTime(), altra.fi.getTime());

        return new FranjaHoraria(
            new Date(minInici),
            new Date(maxFi),
            [...this.usuaris, ...altra.usuaris]
        );
    }
}

export { FranjaHoraria as FranjaHoraris };
