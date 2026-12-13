import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { FranjaHoraria } from "./FranjaHoraria";
import { GestorDisponibilitats } from "./GestorDisponibilitats";
import { Pacient } from "../domain/Pacient";
import { Especialista } from "../domain/Especialista";
import { Protocol } from "../domain/Protocol";
import { TipusActivitat } from "../domain/TipusActivitats";

function dt(hora: number, minut: number = 0, dia: number = 15): Date {
    return new Date(2026, 11, dia, hora, minut, 0, 0);
}

function crearPacient(id: number, nom: string): Pacient {
    const protocol = new Protocol(1, "Protocol Base", 30);
    return new Pacient(id, nom, `${nom.toLowerCase()}@test.cat`, protocol, false, false, []);
}

function crearEspecialista(id: number, nom: string, tipus: TipusActivitat = TipusActivitat.NEUROLOGIA): Especialista {
    return new Especialista(id, nom, `${nom.toLowerCase()}@hospital.cat`, tipus, []);
}

describe("FranjaHoraria", () => {
    it("crea una franja vàlida sense usuaris duplicats i calcula la durada", () => {
        const p1 = crearPacient(1, "Anna");
        const franja = new FranjaHoraria(dt(9, 0), dt(10, 30), [p1, p1]);

        assert.equal(franja.getDuradaMinuts(), 90);
        assert.equal(franja.getUsuaris().length, 1);
        assert.equal(franja.conteUsuari(1), true);
        assert.equal(franja.conteUsuari(2), false);
    });

    it("rebutja franges amb inici >= fi o dates invàlides", () => {
        assert.throws(() => new FranjaHoraria(dt(10, 0), dt(10, 0)));
        assert.throws(() => new FranjaHoraria(dt(11, 0), dt(10, 0)));
        assert.throws(() => new FranjaHoraria(new Date("invalid"), dt(10, 0)));
    });

    it("calcula correctament la intersecció i combina usuaris", () => {
        const p1 = crearPacient(1, "Anna");
        const e1 = crearEspecialista(10, "Dr. Joan");

        const f1 = new FranjaHoraria(dt(9, 0), dt(12, 0), [p1]);
        const f2 = new FranjaHoraria(dt(10, 30), dt(13, 0), [e1]);
        const f3 = new FranjaHoraria(dt(12, 0), dt(14, 0), [e1]); // tangent, sense solapament

        const inter = f1.interseccio(f2);
        assert.notEqual(inter, null);
        assert.equal(inter!.getInici().getTime(), dt(10, 30).getTime());
        assert.equal(inter!.getFi().getTime(), dt(12, 0).getTime());
        assert.equal(inter!.getUsuaris().length, 2);
        assert.equal(inter!.conteUsuari(1), true);
        assert.equal(inter!.conteUsuari(10), true);

        assert.equal(f1.interseccio(f3), null);
    });
});

describe("GestorDisponibilitats - Algorisme d'intersecció dispersa", () => {
    it("fusiona franges solapades i adjacents per a cada usuari", () => {
        const gestor = new GestorDisponibilitats();
        const p1 = crearPacient(1, "Anna");

        gestor.afegirDisponibilitat(p1, dt(11, 0), dt(12, 0));
        gestor.afegirDisponibilitat(p1, dt(9, 0), dt(10, 0));
        gestor.afegirDisponibilitat(p1, dt(10, 0), dt(11, 15)); // toca 9-10 i solapa 11-12

        const franges = gestor.obtenirFrangesPacient(1);
        assert.equal(franges.length, 1);
        assert.equal(franges[0].getInici().getTime(), dt(9, 0).getTime());
        assert.equal(franges[0].getFi().getTime(), dt(12, 0).getTime());
    });

    it("construeix una matriu dispersa emmagatzemant només les interseccions reals", () => {
        const gestor = new GestorDisponibilitats();
        const p1 = crearPacient(1, "Anna");
        const p2 = crearPacient(2, "Marc");
        const p3 = crearPacient(3, "Laia"); // sense cap coincidència

        const e1 = crearEspecialista(101, "Dra. Puig");
        const e2 = crearEspecialista(102, "Dr. Soler");

        // Disponibilitat pacients
        gestor.afegirDisponibilitatPacient(p1, dt(9, 0), dt(12, 0));
        gestor.afegirDisponibilitatPacient(p1, dt(15, 0), dt(17, 0));
        gestor.afegirDisponibilitatPacient(p2, dt(10, 0), dt(11, 0));
        gestor.afegirDisponibilitatPacient(p3, dt(18, 0), dt(20, 0));

        // Disponibilitat especialistes
        gestor.afegirDisponibilitatEspecialista(e1, dt(8, 30), dt(10, 30));
        gestor.afegirDisponibilitatEspecialista(e1, dt(16, 0), dt(17, 30));
        gestor.afegirDisponibilitatEspecialista(e2, dt(13, 0), dt(15, 30));

        const matriu = gestor.construirMatriuInterseccions();

        // p3 no té cap intersecció -> ni tan sols té entrada al mapa extern (estalvi de memòria)
        assert.equal(matriu.has(3), false);

        // p1 coincideix amb e1 (9:00-10:30 i 16:00-17:00) i amb e2 (15:00-15:30)
        const interP1E1 = gestor.obtenirInterseccions(1, 101);
        assert.equal(interP1E1.length, 2);
        assert.equal(interP1E1[0].getInici().getTime(), dt(9, 0).getTime());
        assert.equal(interP1E1[0].getFi().getTime(), dt(10, 30).getTime());
        assert.equal(interP1E1[0].conteUsuari(1), true);
        assert.equal(interP1E1[0].conteUsuari(101), true);

        assert.equal(interP1E1[1].getInici().getTime(), dt(16, 0).getTime());
        assert.equal(interP1E1[1].getFi().getTime(), dt(17, 0).getTime());

        const interP1E2 = gestor.obtenirInterseccions(1, 102);
        assert.equal(interP1E2.length, 1);
        assert.equal(interP1E2[0].getInici().getTime(), dt(15, 0).getTime());
        assert.equal(interP1E2[0].getFi().getTime(), dt(15, 30).getTime());

        // p2 només coincideix amb e1 (10:00-10:30), NO amb e2 -> e2 no existeix a la fila de p2
        assert.equal(matriu.get(2)?.has(102), false);
        const interP2E1 = gestor.obtenirInterseccions(2, 101);
        assert.equal(interP2E1.length, 1);
        assert.equal(interP2E1[0].getInici().getTime(), dt(10, 0).getTime());
        assert.equal(interP2E1[0].getFi().getTime(), dt(10, 30).getTime());

        // Estadístiques: 3 pacients x 2 especialistes = 6 parells possibles, només 3 guardats (50% estalvi)
        const stats = gestor.obtenirEstadistiquesMatriu();
        assert.equal(stats.parellsPossibles, 6);
        assert.equal(stats.parellsAmbInterseccio, 3);
        assert.equal(stats.totalFrangesInterseccio, 4);
        assert.equal(stats.estalviEspaiPercentatge, 50);
    });

    it("filtra per durada mínima sense emmagatzemar interseccions massa curtes", () => {
        const gestor = new GestorDisponibilitats();
        const p1 = crearPacient(1, "Anna");
        const e1 = crearEspecialista(101, "Dra. Puig");

        gestor.afegirDisponibilitatPacient(p1, dt(9, 0), dt(9, 20));  // 20 min solapament
        gestor.afegirDisponibilitatPacient(p1, dt(11, 0), dt(12, 0)); // 45 min solapament
        gestor.afegirDisponibilitatEspecialista(e1, dt(9, 0), dt(10, 0));
        gestor.afegirDisponibilitatEspecialista(e1, dt(11, 15), dt(12, 0));

        gestor.construirMatriuInterseccions(30);
        const inter = gestor.obtenirInterseccions(1, 101);
        assert.equal(inter.length, 1);
        assert.equal(inter[0].getDuradaMinuts(), 45);
    });

    it("retalla o divideix franges quan s'elimina disponibilitat i marca la matriu per recalcular", () => {
        const gestor = new GestorDisponibilitats();
        const p1 = crearPacient(1, "Anna");
        const e1 = crearEspecialista(101, "Dra. Puig");

        gestor.afegirDisponibilitatPacient(p1, dt(9, 0), dt(13, 0));
        gestor.afegirDisponibilitatEspecialista(e1, dt(9, 0), dt(13, 0));

        assert.equal(gestor.obtenirInterseccions(1, 101).length, 1);

        // El pacient deixa d'estar disponible d'10:00 a 11:00 -> es divideix en 2 franges
        gestor.eliminarDisponibilitat(p1, dt(10, 0), dt(11, 0));

        assert.equal(gestor.estaUsuariDisponible(1, dt(9, 0), dt(10, 0)), true);
        assert.equal(gestor.estaUsuariDisponible(1, dt(10, 0), dt(11, 0)), false);
        assert.equal(gestor.estaUsuariDisponible(1, dt(11, 0), dt(13, 0)), true);

        const inter = gestor.obtenirInterseccions(1, 101);
        assert.equal(inter.length, 2);
        assert.equal(inter[0].getDuradaMinuts(), 60);
        assert.equal(inter[1].getDuradaMinuts(), 120);
    });

    it("calcula intersecció múltiple entre un pacient i diversos especialistes", () => {
        const gestor = new GestorDisponibilitats();
        const p1 = crearPacient(1, "Anna");
        const e1 = crearEspecialista(101, "Dra. Puig", TipusActivitat.NEUROLOGIA);
        const e2 = crearEspecialista(102, "Dr. Soler", TipusActivitat.INFERMERIA);

        gestor.afegirDisponibilitatPacient(p1, dt(9, 0), dt(13, 0));
        gestor.afegirDisponibilitatEspecialista(e1, dt(10, 0), dt(12, 0));
        gestor.afegirDisponibilitatEspecialista(e2, dt(11, 0), dt(14, 0));

        const comuns = gestor.calcularInterseccioMultiple([p1, e1, e2], 30);
        assert.equal(comuns.length, 1);
        assert.equal(comuns[0].getInici().getTime(), dt(11, 0).getTime());
        assert.equal(comuns[0].getFi().getTime(), dt(12, 0).getTime());
        assert.equal(comuns[0].getUsuaris().length, 3);
    });

    it("permet consultar mapes per pacient, per especialista i per id de cadena", () => {
        const gestor = new GestorDisponibilitats();
        const p1 = crearPacient(1, "Anna");
        const e1 = crearEspecialista(101, "Dra. Puig");

        gestor.afegirDisponibilitatPacient(p1, dt(9, 0), dt(11, 0));
        gestor.afegirDisponibilitatEspecialista(e1, dt(10, 0), dt(12, 0));

        const mapaPacients = gestor.obtenirMapaDisponibilitatPacients();
        const mapaEspecialistes = gestor.obtenirMapaDisponibilitatEspecialistes();
        assert.equal(mapaPacients.get(p1)?.length, 1);
        assert.equal(mapaEspecialistes.get(e1)?.length, 1);

        const perEspecialista = gestor.obtenirInterseccionsPerEspecialista(101);
        assert.equal(perEspecialista.get(1)?.length, 1);

        assert.equal(gestor.estaDisponible("1", dt(9, 30), dt(10, 30)), true);
        assert.equal(gestor.estaDisponible("1", dt(10, 30), dt(11, 30)), false);
    });
});

describe("Indisponibilitats - disponibilitat completa per defecte", () => {
    it("inicialitza l'horitzó i resta indisponibilitats de pacient", () => {
        const gestor = new GestorDisponibilitats(dt(8), dt(15));
        const p = crearPacient(1, "Anna");
        gestor.afegirIndisponibilitat(p, dt(10), dt(11));
        gestor.afegirIndisponibilitat(p, dt(10,30), dt(12));
        const f = gestor.obtenirFrangesPacient(1);
        assert.deepEqual(f.map(x => x.getDuradaMinuts()), [120,180]);
        assert.equal(gestor.minutsDisponiblesPacient(1, [new FranjaHoraria(dt(9),dt(13)),new FranjaHoraria(dt(12),dt(14))]), 180);
    });
    it("no torna a obrir un calendari completament bloquejat", () => {
        const gestor = new GestorDisponibilitats(dt(8),dt(15));
        const p = crearPacient(1,"Anna");
        gestor.afegirIndisponibilitat(p,dt(8),dt(15));
        gestor.assegurarDisponibilitatCompleta(p);
        assert.equal(gestor.obtenirFrangesPacient(1).length,0);
    });
    it("respecta disponibilitats explícites i els bloquejos del professional", () => {
        const gestor = new GestorDisponibilitats(dt(8),dt(15));
        const p = crearPacient(1,"Anna");
        const e = crearEspecialista(101,"Joan");
        gestor.afegirDisponibilitatPacient(p,dt(9),dt(12));
        gestor.assegurarDisponibilitatCompleta(p);
        gestor.afegirIndisponibilitat(e,dt(10),dt(11));
        assert.equal(gestor.obtenirFrangesPacient(1)[0].getDuradaMinuts(),180);
        assert.deepEqual(gestor.obtenirInterseccions(1,101).map(f=>f.getDuradaMinuts()),[60,60]);
        assert.equal(gestor.estaDisponible("REC:NEU01",dt(9),dt(10)),false);
    });
});
