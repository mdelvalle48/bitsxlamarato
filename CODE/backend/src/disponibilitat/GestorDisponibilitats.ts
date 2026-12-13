import { Especialista } from "../domain/Especialista";
import { Pacient } from "../domain/Pacient";
import { Usuari } from "../domain/Usuari";
import { FranjaHoraria } from "./FranjaHoraria";
import { EstatFranja } from "./EstatFranja";

export interface EstadistiquesMatriuDisponibilitat {
    totalPacients: number;
    totalEspecialistes: number;
    parellsPossibles: number;
    parellsAmbInterseccio: number;
    totalFrangesInterseccio: number;
    estalviEspaiPercentatge: number;
}

/**
 * Gestiona les disponibilitats de pacients i especialistes i construeix
 * una matriu dispersa d'interseccions per emmagatzemar únicament les franges
 * horàries on hi ha coincidència real entre pacient i especialista.
 */
export class GestorDisponibilitats {

    private disponibilitats: Map<string, FranjaHoraria[]>;
    private pacients: Map<number, Pacient>;
    private especialistes: Map<number, Especialista>;
    private disponibilitatPacients: Map<number, FranjaHoraria[]>;
    private disponibilitatEspecialistes: Map<number, FranjaHoraria[]>;
    private matriuInterseccions: Map<number, Map<number, FranjaHoraria[]>>;
    private matriuActualitzada: boolean;
    private ultimaDuradaMinima: number;

    constructor(
        private iniciHoritzó: Date = new Date(2027, 0, 1),
        private fiHoritzó: Date = new Date(2028, 0, 1)
    ) {
        if (!(iniciHoritzó < fiHoritzó)) throw new Error("Horitzó de disponibilitat invàlid");
        this.disponibilitats = new Map();
        this.pacients = new Map();
        this.especialistes = new Map();
        this.disponibilitatPacients = new Map();
        this.disponibilitatEspecialistes = new Map();
        this.matriuInterseccions = new Map();
        this.matriuActualitzada = true;
        this.ultimaDuradaMinima = 0;
    }

    /** Inicialitza només usuaris sense calendari. Un calendari buit ja existent
     * significa indisponibilitat total, no pas disponibilitat completa. */
    public assegurarDisponibilitatCompleta(usuari: Usuari): void {
        if (usuari instanceof Pacient) {
            if (!this.pacients.has(usuari.getId())) {
                this.afegirDisponibilitatPacient(usuari, this.iniciHoritzó, this.fiHoritzó);
            }
        } else if (usuari instanceof Especialista) {
            if (!this.especialistes.has(usuari.getId())) {
                this.afegirDisponibilitatEspecialista(usuari, this.iniciHoritzó, this.fiHoritzó);
            }
        } else throw new Error("Usuari no planificable");
    }

    /** API per al frontend: bloqueja una franja. El recurs professional
     * continua subjecte al seu calendari FREE independent. */
    public afegirIndisponibilitat(usuari: Usuari, inici: Date, fi: Date): void {
        if (!(inici < fi)) throw new Error("Indisponibilitat invàlida");
        this.assegurarDisponibilitatCompleta(usuari);
        this.eliminarDisponibilitat(usuari, inici, fi);
    }

    /** Minuts disponibles en un conjunt de finestres (unió, sense duplicats). */
    public minutsDisponiblesPacient(id: number, finestres: FranjaHoraria[]): number {
        let unio: FranjaHoraria[] = [];
        for (const f of finestres) unio = GestorDisponibilitats.inserirIFusionarFranja(unio, f);
        return GestorDisponibilitats.intersecarLlistesOrdenades(this.obtenirFrangesPacient(id), unio)
            .reduce((s, f) => s + f.getDuradaMinuts(), 0);
    }

    /**
     * Afegeix disponibilitat a un usuari (Pacient o Especialista).
     */
    public afegirDisponibilitat(usuari: Usuari, inici: Date, fi: Date): void {
        if (usuari instanceof Pacient) {
            this.afegirDisponibilitatPacient(usuari, inici, fi);
            return;
        }
        if (usuari instanceof Especialista) {
            this.afegirDisponibilitatEspecialista(usuari, inici, fi);
            return;
        }
        throw new Error("Només es pot afegir disponibilitat a un Pacient o a un Especialista.");
    }

    /**
     * Afegeix una franja de disponibilitat al mapa del pacient,
     * mantenint les franges ordenades i fusionant les solapades o adjacents.
     */
    public afegirDisponibilitatPacient(pacient: Pacient, inici: Date, fi: Date): void {
        const franja = new FranjaHoraria(inici, fi, [pacient]);
        this.afegirFranjaPacient(pacient, franja);
    }

    public afegirFranjaPacient(pacient: Pacient, franja: FranjaHoraria): void {
        const id = pacient.getId();
        this.pacients.set(id, pacient);
        const franjaNormalitzada = this.assegurarUsuariEnFranja(franja, pacient);
        const actual = this.disponibilitatPacients.get(id) ?? [];
        this.disponibilitatPacients.set(
            id,
            GestorDisponibilitats.inserirIFusionarFranja(actual, franjaNormalitzada)
        );
        this.matriuActualitzada = false;
    }

    /**
     * Afegeix una franja de disponibilitat al mapa de l'especialista,
     * mantenint les franges ordenades i fusionant les solapades o adjacents.
     */
    public afegirDisponibilitatEspecialista(especialista: Especialista, inici: Date, fi: Date): void {
        const franja = new FranjaHoraria(inici, fi, [especialista]);
        this.afegirFranjaEspecialista(especialista, franja);
    }

    public afegirFranjaEspecialista(especialista: Especialista, franja: FranjaHoraria): void {
        const id = especialista.getId();
        this.especialistes.set(id, especialista);
        const franjaNormalitzada = this.assegurarUsuariEnFranja(franja, especialista);
        const actual = this.disponibilitatEspecialistes.get(id) ?? [];
        this.disponibilitatEspecialistes.set(
            id,
            GestorDisponibilitats.inserirIFusionarFranja(actual, franjaNormalitzada)
        );
        this.matriuActualitzada = false;
    }

    /**
     * Elimina un interval de disponibilitat d'un usuari (Pacient o Especialista),
     * retallant o dividint franges existents si cal.
     */
    public eliminarDisponibilitat(usuari: Usuari, inici: Date, fi: Date): void {
        if (usuari instanceof Pacient) {
            this.eliminarDisponibilitatPacient(usuari.getId(), inici, fi);
            return;
        }
        if (usuari instanceof Especialista) {
            this.eliminarDisponibilitatEspecialista(usuari.getId(), inici, fi);
            return;
        }
        throw new Error("Només es pot eliminar disponibilitat d'un Pacient o d'un Especialista.");
    }

    public eliminarDisponibilitatPacient(pacientId: number, inici: Date, fi: Date): void {
        const actual = this.disponibilitatPacients.get(pacientId);
        if (!actual) {
            return;
        }
        const resultant = GestorDisponibilitats.restarIntervalDeLlista(actual, inici, fi);
        if (resultant.length === 0) {
            this.disponibilitatPacients.delete(pacientId);
        } else {
            this.disponibilitatPacients.set(pacientId, resultant);
        }
        this.matriuActualitzada = false;
    }

    public eliminarDisponibilitatEspecialista(especialistaId: number, inici: Date, fi: Date): void {
        const actual = this.disponibilitatEspecialistes.get(especialistaId);
        if (!actual) {
            return;
        }
        const resultant = GestorDisponibilitats.restarIntervalDeLlista(actual, inici, fi);
        if (resultant.length === 0) {
            this.disponibilitatEspecialistes.delete(especialistaId);
        } else {
            this.disponibilitatEspecialistes.set(especialistaId, resultant);
        }
        this.matriuActualitzada = false;
    }

    /**
     * Construeix la matriu dispersa d'interseccions entre els mapes de disponibilitat
     * de pacients i especialistes. Només s'emmagatzemen els parells (pacient, especialista)
     * que tenen almenys una franja d'intersecció vàlida.
     */
    public construirMatriuInterseccions(
        duradaMinimaMinuts: number = 0
    ): Map<number, Map<number, FranjaHoraria[]>> {
        if (duradaMinimaMinuts < 0 || Number.isNaN(duradaMinimaMinuts)) {
            throw new Error("La durada mínima en minuts ha de ser un nombre no negatiu.");
        }

        this.matriuInterseccions.clear();

        for (const [pacientId, frangesPacient] of this.disponibilitatPacients.entries()) {
            if (frangesPacient.length === 0) {
                continue;
            }

            const pMinInici = frangesPacient[0].getInici().getTime();
            const pMaxFi = frangesPacient[frangesPacient.length - 1].getFi().getTime();
            const filaEspecialistes = new Map<number, FranjaHoraria[]>();

            for (const [especialistaId, frangesEspecialista] of this.disponibilitatEspecialistes.entries()) {
                if (frangesEspecialista.length === 0) {
                    continue;
                }

                const eMinInici = frangesEspecialista[0].getInici().getTime();
                const eMaxFi = frangesEspecialista[frangesEspecialista.length - 1].getFi().getTime();

                // Descart O(1) si els rangs globals del pacient i l'especialista no se solapen
                if (pMaxFi <= eMinInici || eMaxFi <= pMinInici) {
                    continue;
                }

                const interseccions = GestorDisponibilitats.intersecarLlistesOrdenades(
                    frangesPacient,
                    frangesEspecialista,
                    duradaMinimaMinuts
                );

                // Només guardem a la matriu si realment existeix intersecció
                if (interseccions.length > 0) {
                    filaEspecialistes.set(especialistaId, interseccions);
                }
            }

            // Només guardem la fila del pacient si té almenys un especialista compatible
            if (filaEspecialistes.size > 0) {
                this.matriuInterseccions.set(pacientId, filaEspecialistes);
            }
        }

        this.matriuActualitzada = true;
        this.ultimaDuradaMinima = duradaMinimaMinuts;

        return this.matriuInterseccions;
    }

    public obtenirMatriuInterseccions(
        duradaMinimaMinuts?: number
    ): Map<number, Map<number, FranjaHoraria[]>> {
        this.assegurarMatriuActualitzada(duradaMinimaMinuts);
        return this.matriuInterseccions;
    }

    public obtenirInterseccions(
        pacientId: number,
        especialistaId: number,
        duradaMinimaMinuts?: number
    ): FranjaHoraria[] {
        this.assegurarMatriuActualitzada(duradaMinimaMinuts);
        const fila = this.matriuInterseccions.get(pacientId);
        if (!fila) {
            return [];
        }
        return [...(fila.get(especialistaId) ?? [])];
    }

    public obtenirInterseccionsPerPacient(
        pacientId: number,
        duradaMinimaMinuts?: number
    ): Map<number, FranjaHoraria[]> {
        this.assegurarMatriuActualitzada(duradaMinimaMinuts);
        const fila = this.matriuInterseccions.get(pacientId);
        if (!fila) {
            return new Map();
        }
        const copia = new Map<number, FranjaHoraria[]>();
        for (const [especialistaId, franges] of fila.entries()) {
            copia.set(especialistaId, [...franges]);
        }
        return copia;
    }

    public obtenirInterseccionsPerEspecialista(
        especialistaId: number,
        duradaMinimaMinuts?: number
    ): Map<number, FranjaHoraria[]> {
        this.assegurarMatriuActualitzada(duradaMinimaMinuts);
        const resultat = new Map<number, FranjaHoraria[]>();
        for (const [pacientId, fila] of this.matriuInterseccions.entries()) {
            const franges = fila.get(especialistaId);
            if (franges && franges.length > 0) {
                resultat.set(pacientId, [...franges]);
            }
        }
        return resultat;
    }

    public obtenirTotesLesInterseccions(duradaMinimaMinuts?: number): FranjaHoraria[] {
        this.assegurarMatriuActualitzada(duradaMinimaMinuts);
        const totes: FranjaHoraria[] = [];
        for (const fila of this.matriuInterseccions.values()) {
            for (const franges of fila.values()) {
                totes.push(...franges);
            }
        }
        totes.sort((a, b) => a.getInici().getTime() - b.getInici().getTime());
        return totes;
    }

    /**
     * Calcula les franges horàries on coincideixen simultàniament tots els usuaris indicats
     * (útil per visites amb múltiples especialistes i un pacient).
     */
    public calcularInterseccioMultiple(
        usuaris: Usuari[],
        duradaMinimaMinuts: number = 0
    ): FranjaHoraria[] {
        if (usuaris.length === 0) {
            return [];
        }

        let resultat = this.obtenirFrangesUsuari(usuaris[0]);
        if (resultat.length === 0) {
            return [];
        }

        for (let i = 1; i < usuaris.length; i++) {
            const frangesSeguent = this.obtenirFrangesUsuari(usuaris[i]);
            if (frangesSeguent.length === 0) {
                return [];
            }
            resultat = GestorDisponibilitats.intersecarLlistesOrdenades(
                resultat,
                frangesSeguent,
                duradaMinimaMinuts
            );
            if (resultat.length === 0) {
                return [];
            }
        }

        if (duradaMinimaMinuts > 0) {
            return resultat.filter((f) => f.getDuradaMinuts() >= duradaMinimaMinuts);
        }
        return resultat;
    }

    public obtenirMapaDisponibilitatPacients(): Map<Pacient, FranjaHoraria[]> {
        const mapa = new Map<Pacient, FranjaHoraria[]>();
        for (const [id, franges] of this.disponibilitatPacients.entries()) {
            const pacient = this.pacients.get(id);
            if (pacient) {
                mapa.set(pacient, [...franges]);
            }
        }
        return mapa;
    }

    public obtenirMapaDisponibilitatEspecialistes(): Map<Especialista, FranjaHoraria[]> {
        const mapa = new Map<Especialista, FranjaHoraria[]>();
        for (const [id, franges] of this.disponibilitatEspecialistes.entries()) {
            const especialista = this.especialistes.get(id);
            if (especialista) {
                mapa.set(especialista, [...franges]);
            }
        }
        return mapa;
    }

    public obtenirFrangesPacient(pacientId: number): FranjaHoraria[] {
        return [...(this.disponibilitatPacients.get(pacientId) ?? [])];
    }

    public teCalendariEspecialista(especialistaId: number): boolean {
        return this.especialistes.has(especialistaId);
    }

    public obtenirFrangesEspecialista(especialistaId: number): FranjaHoraria[] {
        return [...(this.disponibilitatEspecialistes.get(especialistaId) ?? [])];
    }

    public estaUsuariDisponible(usuariId: number, inici: Date, fi: Date): boolean {
        const frangesPacient = this.disponibilitatPacients.get(usuariId);
        if (frangesPacient && GestorDisponibilitats.conteIntervalEnLlista(frangesPacient, inici, fi)) {
            return true;
        }
        const frangesEspecialista = this.disponibilitatEspecialistes.get(usuariId);
        if (frangesEspecialista && GestorDisponibilitats.conteIntervalEnLlista(frangesEspecialista, inici, fi)) {
            return true;
        }
        return false;
    }

    public obtenirEstadistiquesMatriu(duradaMinimaMinuts?: number): EstadistiquesMatriuDisponibilitat {
        this.assegurarMatriuActualitzada(duradaMinimaMinuts);

        const totalPacients = this.disponibilitatPacients.size;
        const totalEspecialistes = this.disponibilitatEspecialistes.size;
        const parellsPossibles = totalPacients * totalEspecialistes;

        let parellsAmbInterseccio = 0;
        let totalFrangesInterseccio = 0;

        for (const fila of this.matriuInterseccions.values()) {
            parellsAmbInterseccio += fila.size;
            for (const franges of fila.values()) {
                totalFrangesInterseccio += franges.length;
            }
        }

        const estalviEspaiPercentatge =
            parellsPossibles === 0
                ? 0
                : Number((((parellsPossibles - parellsAmbInterseccio) / parellsPossibles) * 100).toFixed(2));

        return {
            totalPacients,
            totalEspecialistes,
            parellsPossibles,
            parellsAmbInterseccio,
            totalFrangesInterseccio,
            estalviEspaiPercentatge,
        };
    }

    public obtenirFranges(id: string): FranjaHoraria[] {
        const generiques = this.disponibilitats.get(id);
        if (generiques) {
            return [...generiques];
        }

        const numericId = Number(id);
        if (Number.isInteger(numericId)) {
            const dePacient = this.disponibilitatPacients.get(numericId);
            if (dePacient) {
                return [...dePacient];
            }
            const dEspecialista = this.disponibilitatEspecialistes.get(numericId);
            if (dEspecialista) {
                return [...dEspecialista];
            }
        }

        return [];
    }

    public estaDisponible(id: string, inici: Date, fi: Date): boolean {
        const franges = this.obtenirFranges(id);
        return GestorDisponibilitats.conteIntervalEnLlista(franges, inici, fi);
    }

    public afegirFranja(id: string, franja: FranjaHoraria): void {
        const actual = this.disponibilitats.get(id) ?? [];
        this.disponibilitats.set(id, GestorDisponibilitats.inserirIFusionarFranja(actual, franja));
    }

    public eliminarFranja(id: string, franja: FranjaHoraria): void {
        const actual = this.disponibilitats.get(id);
        if (!actual) {
            return;
        }
        const resultant = GestorDisponibilitats.restarIntervalDeLlista(
            actual,
            franja.getInici(),
            franja.getFi()
        );
        if (resultant.length === 0) {
            this.disponibilitats.delete(id);
        } else {
            this.disponibilitats.set(id, resultant);
        }
    }

    private obtenirFrangesUsuari(usuari: Usuari): FranjaHoraria[] {
        if (usuari instanceof Pacient) {
            return this.disponibilitatPacients.get(usuari.getId()) ?? [];
        }
        if (usuari instanceof Especialista) {
            return this.disponibilitatEspecialistes.get(usuari.getId()) ?? [];
        }
        return [];
    }

    private assegurarUsuariEnFranja(franja: FranjaHoraria, usuari: Usuari): FranjaHoraria {
        if (franja.conteUsuari(usuari.getId())) {
            return franja;
        }
        return new FranjaHoraria(franja.getInici(), franja.getFi(), [...franja.getUsuaris(), usuari]);
    }

    private assegurarMatriuActualitzada(duradaMinimaMinuts?: number): void {
        const duradaObjectiu = duradaMinimaMinuts ?? this.ultimaDuradaMinima;
        if (!this.matriuActualitzada || duradaObjectiu !== this.ultimaDuradaMinima) {
            this.construirMatriuInterseccions(duradaObjectiu);
        }
    }

    private static conteIntervalEnLlista(franges: FranjaHoraria[], inici: Date, fi: Date): boolean {
        if (inici.getTime() >= fi.getTime()) {
            return false;
        }
        return franges.some((f) => f.conteInterval(inici, fi));
    }

    /**
     * Inserta una franja en una llista ja ordenada i disjunta, fusionant
     * qualsevol franja solapada o adjacent en temps O(n).
     */
    private static inserirIFusionarFranja(
        llistaActual: FranjaHoraria[],
        novaFranja: FranjaHoraria
    ): FranjaHoraria[] {
        const resultat: FranjaHoraria[] = [];
        let fusionada = novaFranja;
        let inserida = false;

        for (const actual of llistaActual) {
            if (actual.getFi().getTime() < fusionada.getInici().getTime()) {
                resultat.push(actual);
            } else if (actual.esAdjacentOSeSolapa(fusionada)) {
                fusionada = fusionada.fusionar(actual);
            } else {
                if (!inserida) {
                    resultat.push(fusionada);
                    inserida = true;
                }
                resultat.push(actual);
            }
        }

        if (!inserida) {
            resultat.push(fusionada);
        }

        return resultat;
    }

    /**
     * Resta un interval [inici, fi] d'una llista ordenada de franges,
     * retallant o partint les franges afectades.
     */
    private static restarIntervalDeLlista(
        llistaActual: FranjaHoraria[],
        inici: Date,
        fi: Date
    ): FranjaHoraria[] {
        if (Number.isNaN(inici.getTime()) || Number.isNaN(fi.getTime()) || inici.getTime() >= fi.getTime()) {
            throw new Error("L'interval a eliminar ha de tenir una data d'inici anterior a la de fi.");
        }

        const iniciMs = inici.getTime();
        const fiMs = fi.getTime();
        const resultat: FranjaHoraria[] = [];

        for (const franja of llistaActual) {
            const fIniciMs = franja.getInici().getTime();
            const fFiMs = franja.getFi().getTime();

            if (fFiMs <= iniciMs || fiMs <= fIniciMs) {
                resultat.push(franja);
                continue;
            }

            const usuaris = franja.getUsuaris();
            if (fIniciMs < iniciMs) {
                resultat.push(new FranjaHoraria(new Date(fIniciMs), new Date(iniciMs), usuaris));
            }
            if (fiMs < fFiMs) {
                resultat.push(new FranjaHoraria(new Date(fiMs), new Date(fFiMs), usuaris));
            }
        }

        return resultat;
    }

    /**
     * Algorisme de dos punters en O(n + m) per calcular la intersecció de dues
     * llistes ordenades i disjuntes de franges horàries.
     */
    private static intersecarLlistesOrdenades(
        llistaA: FranjaHoraria[],
        llistaB: FranjaHoraria[],
        duradaMinimaMinuts: number = 0
    ): FranjaHoraria[] {
        const resultat: FranjaHoraria[] = [];
        let i = 0;
        let j = 0;

        while (i < llistaA.length && j < llistaB.length) {
            const franjaA = llistaA[i];
            const franjaB = llistaB[j];

            const interseccio = franjaA.interseccio(franjaB);
            if (interseccio !== null && interseccio.getDuradaMinuts() >= duradaMinimaMinuts) {
                resultat.push(interseccio);
            }

            if (franjaA.getFi().getTime() <= franjaB.getFi().getTime()) {
                i++;
            } else {
                j++;
            }
        }

        return resultat;
    }
}
