import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { GestorDisponibilitats } from "./disponibilitat/GestorDisponibilitats";
import { FranjaHoraria } from "./disponibilitat/FranjaHoraria";
import { disponibilitatPactient as DisponibilitatPacient } from "./disponibilitat/DisponibilitatPacient";
import { Pacient } from "./domain/Pacient";
import { Especialista } from "./domain/Especialista";
import { Coordinador } from "./domain/Coordinador";
import { Protocol } from "./domain/Protocol";
import { Visita } from "./domain/Visita";
import { Activitat } from "./domain/Activitat";
import { ActivitatVisita } from "./domain/ActivitatVisitat";
import { Recurs } from "./domain/Recurs";
import { Cita } from "./domain/Cita";
import { EstatCita } from "./domain/EstatCita";
import { TipusActivitat } from "./domain/TipusActivitats";
import { TipusRecurs } from "./domain/TipusRecurs";
import { Usuari } from "./domain/Usuari";
import { Greedy, IDS_NEURO_RUTA } from "./algorithm/Greedy";
import { IdsNeuroRuta, activitatAplicable } from "./algorithm/ValidadorRestriccions";
import { ResultatPlanificacio } from "./algorithm/TipusPlanificacio";

const PORT = Number(process.env.PORT || 3005);
const COORDINATOR_PASSCODE = process.env.COORDINATOR_PASSCODE || "COORD2026";

type RolUsuari = "pacient" | "especialista" | "coordinador";

interface SessionInfo {
    token: string;
    rol: RolUsuari;
    usuariId: number;
    name: string;
    especialitat?: string;
}

interface CitaSerialitzada {
    id: string;
    citaNumericId: number;
    pacientId: number;
    pacientNom: string;
    especialistaId: number | null;
    especialistaNom: string;
    especialitat: string;
    visitaId: number;
    visitaNom: string;
    activitatId: number;
    activitat: string;
    inici: string;
    fi: string;
    duradaMinuts: number;
    sala: string;
    recursos: string[];
    estat: string;
    pacientFranges: ReturnType<typeof serialitzarFranja>[];
    especialistaFranges: ReturnType<typeof serialitzarFranja>[];
}

interface ActivitatPendentSerialitzada {
    pacientId: number;
    pacientNom: string;
    visitaNom: string;
    activitatNom: string;
    obligatoria: boolean;
    motiu: string;
    pacientFrangesCount: number;
}

interface PlanificacioSerialitzada {
    datasetMode: "demo" | "neuro-ruta";
    executatEn: string;
    totalEsperades: number;
    totalAssignades: number;
    totalPendents: number;
    cites: CitaSerialitzada[];
    noAssignades: ActivitatPendentSerialitzada[];
    d0Planificats: Record<number, string>;
    conflictes: string[];
}

const sessions = new Map<string, SessionInfo>();

let gestor = new GestorDisponibilitats(new Date(2026, 0, 1), new Date(2028, 0, 1));
const registrePacients = new Map<number, Pacient>();
const registreEspecialistes = new Map<number, Especialista>();
let coordinador = new Coordinador(9001, "Coordinador Clínic", "coordinador@hospital.cat", []);
let protocolActiu = new Protocol(1, "NEURO-RUTA Demo", 30);
let recursosActius: Recurs[] = [];
let disponibilitatsPacients: DisponibilitatPacient[] = [];
let citesInicials: Cita[] = [];
let idsActius: IdsNeuroRuta = { ...IDS_NEURO_RUTA };
let iniciPlanificacioActiu = new Date(2026, 11, 14);
let datasetMode: "demo" | "neuro-ruta" = "demo";
let ultimaPlanificacio: PlanificacioSerialitzada | null = null;
let nextId = 1;

function dt(hora: number, minut: number = 0, dia: number = 15, mes: number = 11, any: number = 2026): Date {
    return new Date(any, mes, dia, hora, minut, 0, 0);
}

function diaISO(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function crearRecursDemo(): Recurs[] {
    return [
        new Recurs("NEU01", "Neurologia 1", TipusRecurs.NEU, "A", false),
        new Recurs("INF01", "Infermeria 1", TipusRecurs.ENF, "A", false),
        new Recurs("NPS01", "Neuropsicologia 1", TipusRecurs.NPS, "A", false),
        new Recurs("CON01", "Consulta 1", TipusRecurs.CONS, "A", false),
        new Recurs("CON02", "Consulta 2", TipusRecurs.CONS, "A", false),
        new Recurs("BOX01", "Box infermeria 1", TipusRecurs.BOX, "A", false),
        new Recurs("CAD01", "Cadira infusió 1", TipusRecurs.CADIRA, "A", false),
        new Recurs("NPSALA01", "Sala neuropsicologia 1", TipusRecurs.SALA_NPS, "A", false),
    ];
}

function crearProtocolDemo(): Protocol {
    const a01 = new Activitat(1, "Consentiment informat", "Signatura i explicació inicial", 30, 0, TipusActivitat.NEUROLOGIA, [TipusRecurs.NEU, TipusRecurs.CONS], 0);
    const a02 = new Activitat(2, "Visita neurològica", "Revisió clínica completa", 45, 0, TipusActivitat.NEUROLOGIA, [TipusRecurs.NEU, TipusRecurs.CONS], 0);
    const a03 = new Activitat(3, "Constants i extracció", "Extracció i paràmetres vitals", 30, 0, TipusActivitat.INFERMERIA, [TipusRecurs.ENF, TipusRecurs.BOX], 0);
    const a04 = new Activitat(4, "Avaluació neuropsicològica", "Tests cognitius", 60, 15, TipusActivitat.NEUROPSICOLOGIA, [TipusRecurs.NPS, TipusRecurs.SALA_NPS], 0);
    const a08 = new Activitat(8, "Validació elegibilitat", "Revisió clínica d'elegibilitat", 20, 0, TipusActivitat.NEUROLOGIA, [TipusRecurs.NEU, TipusRecurs.CONS], 0);
    const a09 = new Activitat(9, "Administració i observació", "Sessió clínica controlada", 60, 0, TipusActivitat.INFERMERIA, [TipusRecurs.ENF, TipusRecurs.CADIRA], 0);
    const a10 = new Activitat(10, "Tancament de visita", "Revisió final de visita", 20, 0, TipusActivitat.NEUROLOGIA, [TipusRecurs.NEU, TipusRecurs.CONS], 0);

    const protocol = new Protocol(1, "NEURO-RUTA Demo", 14);
    const visitaS = new Visita(
        1,
        protocol,
        "Selecció",
        "Valoració inicial",
        [
            new ActivitatVisita(a01, true),
            new ActivitatVisita(a03, true),
            new ActivitatVisita(a02, true),
            new ActivitatVisita(a04, true),
            new ActivitatVisita(a10, true),
        ],
        [],
        -3,
        0
    );
    const visitaB = new Visita(
        2,
        protocol,
        "Basal",
        "Visita basal i administració",
        [
            new ActivitatVisita(a08, true),
            new ActivitatVisita(a09, true),
            new ActivitatVisita(a10, true),
        ],
        [],
        0,
        2
    );

    protocol.afegirVisita(visitaS);
    protocol.afegirVisita(visitaB);
    return protocol;
}

function afegirDisponibilitatPacientSiCal(nom: string, acceptaTau = false, elegibleTau = false): Pacient {
    const id = nextId++;
    const pacient = new Pacient(
        id,
        nom,
        `${nom.toLowerCase().replace(/\s+/g, ".")}@pacient.cat`,
        protocolActiu,
        acceptaTau,
        elegibleTau,
        []
    );
    registrePacients.set(id, pacient);
    coordinador = new Coordinador(
        coordinador.getId(),
        coordinador.getName(),
        coordinador.getEmail(),
        Array.from(registrePacients.values())
    );
    return pacient;
}

function crearEspecialistaIntern(nom: string, tipus: TipusActivitat = TipusActivitat.NEUROLOGIA, recursosPropis?: Recurs[]): Especialista {
    const id = nextId++;
    let assignats = recursosPropis;
    if (!assignats || assignats.length === 0) {
        const grupNecessari =
            tipus === TipusActivitat.INFERMERIA
                ? TipusRecurs.ENF
                : tipus === TipusActivitat.NEUROPSICOLOGIA
                  ? TipusRecurs.NPS
                  : TipusRecurs.NEU;
        assignats = recursosActius.filter((r) => r.getTipus() === grupNecessari).slice(0, 1);
    }
    const especialista = new Especialista(
        id,
        nom,
        `${nom.toLowerCase().replace(/\s+/g, ".")}@hospital.cat`,
        tipus,
        assignats
    );
    registreEspecialistes.set(id, especialista);
    return especialista;
}

function executarPlanificacio(): PlanificacioSerialitzada {
    const pacientsLlista = Array.from(registrePacients.values());
    const especialistesLlista = Array.from(registreEspecialistes.values());

    // Evitar que Greedy atorgui disponibilitat completa de 2 anys a usuaris acabats de crear sense franges
    const pacientsAmbFranges = pacientsLlista.filter((p) => gestor.obtenirFrangesPacient(p.getId()).length > 0);
    const especialistesAmbFranges = especialistesLlista.filter(
        (e) => gestor.obtenirFrangesEspecialista(e.getId()).length > 0
    );

    const pacientsSenseFranges = pacientsLlista.filter((p) => gestor.obtenirFrangesPacient(p.getId()).length === 0);

    const motor = new Greedy(
        pacientsAmbFranges,
        especialistesAmbFranges,
        recursosActius,
        gestor,
        disponibilitatsPacients,
        citesInicials
    );

    const resultat: ResultatPlanificacio = motor.planificar(idsActius, iniciPlanificacioActiu, true);

    const clau = (p: Pacient, v: Visita, a: Activitat) => `${p.getId()}:${v.getId()}:${a.getId()}`;
    const esperades = new Set(
        pacientsLlista.flatMap((p) =>
            p
                .getProtocol()
                .getVisitas()
                .flatMap((v) =>
                    v
                        .getActivitatsAssociades()
                        .filter((a) => activitatAplicable(p, v, a.getActivitat(), idsActius))
                        .map((a) => clau(p, v, a.getActivitat()))
                )
        )
    );

    const citesSerialitzades: CitaSerialitzada[] = resultat.cites.map((c) => {
        const esp = c.getEspecialista();
        const pacId = c.getPacient().getId();
        const espId = esp ? esp.getId() : null;
        const salaRec = c
            .getRecursos()
            .find((r) => ![TipusRecurs.NEU, TipusRecurs.ENF, TipusRecurs.NPS, TipusRecurs.PET, TipusRecurs.RM].includes(r.getTipus()));

        return {
            id: `c-${c.getId()}`,
            citaNumericId: c.getId(),
            pacientId: pacId,
            pacientNom: c.getPacient().getName(),
            especialistaId: espId,
            especialistaNom: esp ? esp.getName() : "Equip tècnic d'imatge",
            especialitat: esp ? esp.getEspecialistaDe() : c.getActivitat().getTipus(),
            visitaId: c.getVisita().getId(),
            visitaNom: c.getVisita().getName(),
            activitatId: c.getActivitat().getId(),
            activitat: c.getActivitat().getName(),
            inici: c.getDataHoraInici().toISOString(),
            fi: c.getDataHoraFi().toISOString(),
            duradaMinuts: c.getActivitat().getDurada(),
            sala: salaRec ? salaRec.getName() : c.getRecursos().map((r) => r.getName()).join(", "),
            recursos: c.getRecursos().map((r) => r.getId()),
            estat: EstatCita[c.getEstat()] ?? "PENDENTDECONFIRMAR",
            pacientFranges: gestor.obtenirFrangesPacient(pacId).map(serialitzarFranja),
            especialistaFranges: espId ? gestor.obtenirFrangesEspecialista(espId).map(serialitzarFranja) : [],
        };
    });

    const pendentsSerialitzades: ActivitatPendentSerialitzada[] = resultat.noAssignades.map((n) => ({
        pacientId: n.tasca.getPacient().getId(),
        pacientNom: n.tasca.getPacient().getName(),
        visitaNom: n.tasca.getVisita().getName(),
        activitatNom: n.tasca.getActivitat().getName(),
        obligatoria: n.tasca.getObligatoria(),
        motiu: n.motiu,
        pacientFrangesCount: gestor.obtenirFrangesPacient(n.tasca.getPacient().getId()).length,
    }));

    for (const p of pacientsSenseFranges) {
        for (const v of p.getProtocol().getVisitas()) {
            for (const av of v.getActivitatsAssociades()) {
                if (activitatAplicable(p, v, av.getActivitat(), idsActius)) {
                    pendentsSerialitzades.push({
                        pacientId: p.getId(),
                        pacientNom: p.getName(),
                        visitaNom: v.getName(),
                        activitatNom: av.getActivitat().getName(),
                        obligatoria: av.isObligatori(),
                        motiu: "El pacient encara no ha definit franges de disponibilitat",
                        pacientFrangesCount: 0,
                    });
                }
            }
        }
    }

    const d0Planificats: Record<number, string> = {};
    for (const [id, data] of resultat.d0Planificats.entries()) {
        d0Planificats[id] = diaISO(data);
    }

    ultimaPlanificacio = {
        datasetMode,
        executatEn: new Date().toISOString(),
        totalEsperades: esperades.size,
        totalAssignades: citesSerialitzades.length,
        totalPendents: pendentsSerialitzades.length,
        cites: citesSerialitzades,
        noAssignades: pendentsSerialitzades,
        d0Planificats,
        conflictes: resultat.conflictes,
    };

    return ultimaPlanificacio;
}

function carregarExemple(): void {
    datasetMode = "demo";
    gestor = new GestorDisponibilitats(new Date(2026, 0, 1), new Date(2028, 0, 1));
    registrePacients.clear();
    registreEspecialistes.clear();
    disponibilitatsPacients = [];
    citesInicials = [];
    nextId = 1;
    idsActius = { ...IDS_NEURO_RUTA };
    iniciPlanificacioActiu = new Date(2026, 11, 14);

    recursosActius = crearRecursDemo();
    protocolActiu = crearProtocolDemo();

    // Els recursos físics estan disponibles tot l'horitzó; la restricció real prové de pacients i especialistes
    for (const r of recursosActius) {
        gestor.afegirFranja("REC:" + r.getId(), new FranjaHoraria(new Date(2026, 0, 1), new Date(2028, 0, 1)));
    }

    const anna = afegirDisponibilitatPacientSiCal("Anna", false, false);
    const marc = afegirDisponibilitatPacientSiCal("Marc", false, false);
    const laia = afegirDisponibilitatPacientSiCal("Laia", false, false);

    disponibilitatsPacients = [
        new DisponibilitatPacient(anna.getId(), dt(0, 0, 15), dt(0, 0, 17), dt(0, 0, 16), 240, false),
        new DisponibilitatPacient(marc.getId(), dt(0, 0, 15), dt(0, 0, 17), dt(0, 0, 16), 240, false),
        new DisponibilitatPacient(laia.getId(), dt(0, 0, 15), dt(0, 0, 17), dt(0, 0, 16), 240, false),
    ];

    const draPuig = crearEspecialistaIntern("Dra. Puig", TipusActivitat.NEUROLOGIA, [recursosActius[0]]);
    const drSoler = crearEspecialistaIntern("Dr. Soler", TipusActivitat.INFERMERIA, [recursosActius[1]]);
    const draVidal = crearEspecialistaIntern("Dra. Vidal", TipusActivitat.NEUROPSICOLOGIA, [recursosActius[2]]);

    // Disponibilitat d'Anna (coincideix amb els tres especialistes entre els dies 15 i 16)
    gestor.afegirDisponibilitatPacient(anna, dt(9, 0, 15), dt(12, 0, 15));
    gestor.afegirDisponibilitatPacient(anna, dt(15, 0, 15), dt(17, 0, 15));
    gestor.afegirDisponibilitatPacient(anna, dt(9, 0, 16), dt(13, 30, 16));

    // Disponibilitat de Marc
    gestor.afegirDisponibilitatPacient(marc, dt(10, 0, 15), dt(13, 0, 15));
    gestor.afegirDisponibilitatPacient(marc, dt(10, 0, 16), dt(13, 30, 16));

    // Disponibilitat de Laia (franja de tarda sense coincidència inicial amb especialistes)
    gestor.afegirDisponibilitatPacient(laia, dt(18, 0, 15), dt(20, 0, 15));

    // Disponibilitats d'especialistes
    gestor.afegirDisponibilitatEspecialista(draPuig, dt(8, 30, 15), dt(11, 30, 15));
    gestor.afegirDisponibilitatEspecialista(draPuig, dt(16, 0, 15), dt(17, 30, 15));
    gestor.afegirDisponibilitatEspecialista(draPuig, dt(9, 0, 16), dt(13, 30, 16));

    gestor.afegirDisponibilitatEspecialista(drSoler, dt(9, 0, 15), dt(15, 30, 15));
    gestor.afegirDisponibilitatEspecialista(drSoler, dt(9, 0, 16), dt(13, 30, 16));

    gestor.afegirDisponibilitatEspecialista(draVidal, dt(10, 0, 15), dt(14, 0, 15));
    gestor.afegirDisponibilitatEspecialista(draVidal, dt(10, 0, 16), dt(13, 0, 16));

    executarPlanificacio();
}

function resoldreCarpetaGreedy(): string {
    const candidates = [
        path.resolve(__dirname, "data/greedy"),
        path.resolve(process.cwd(), "backend/src/data/greedy"),
        path.resolve(process.cwd(), "src/data/greedy"),
    ];
    for (const c of candidates) {
        if (fs.existsSync(path.join(c, "recursos.csv"))) {
            return c;
        }
    }
    throw new Error("No s'ha trobat el dataset NEURO-RUTA 02 (data/greedy).");
}

function parseCsv(carpeta: string, nom: string): Record<string, string>[] {
    const text = fs.readFileSync(path.join(carpeta, nom + ".csv"), "utf8").replace(/^\uFEFF/, "");
    const files: string[][] = [];
    let fila: string[] = [];
    let camp = "";
    let dins = false;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (c === '"') {
            if (dins && text[i + 1] === '"') {
                camp += '"';
                i++;
            } else {
                dins = !dins;
            }
        } else if (!dins && c === ",") {
            fila.push(camp);
            camp = "";
        } else if (!dins && (c === "\n" || c === "\r")) {
            if (c === "\r" && text[i + 1] === "\n") i++;
            fila.push(camp);
            files.push(fila);
            fila = [];
            camp = "";
        } else {
            camp += c;
        }
    }
    if (fila.length || camp) {
        fila.push(camp);
        files.push(fila);
    }
    const cap = files.shift() ?? [];
    return files
        .filter((f) => f.some(Boolean))
        .map((f) => Object.fromEntries(cap.map((k, i) => [k, f[i]])));
}

function carregarDatasetNeuroRuta(): void {
    const carpeta = resoldreCarpetaGreedy();
    datasetMode = "neuro-ruta";
    const inici = new Date(2027, 0, 31);
    const fiHoritzo = new Date(2028, 0, 1);
    gestor = new GestorDisponibilitats(new Date(2027, 0, 1), fiHoritzo);
    registrePacients.clear();
    registreEspecialistes.clear();
    disponibilitatsPacients = [];
    citesInicials = [];
    idsActius = { ...IDS_NEURO_RUTA };
    iniciPlanificacioActiu = inici;

    const num = (id: string) => Number(id.replace(/^\D+/, ""));
    const yes = (s: string) => s === "YES";
    const parseData = (d: string, h = "00:00") => new Date(`${d}T${h}:00`);

    const dadesRecursos = parseCsv(carpeta, "recursos");
    const dadesCalendari = parseCsv(carpeta, "calendaris_2027");
    const dadesActivitats = parseCsv(carpeta, "activitats");
    const dadesVisites = parseCsv(carpeta, "visites");
    const soa = parseCsv(carpeta, "schedule_of_activities");
    const dadesPacients = parseCsv(carpeta, "participants");
    const disponibilitats = parseCsv(carpeta, "disponibilitat_participants");
    const dadesInicials = parseCsv(carpeta, "cites_inicials");

    const tipusProfessional: Partial<Record<TipusRecurs, TipusActivitat>> = {
        [TipusRecurs.NEU]: TipusActivitat.NEUROLOGIA,
        [TipusRecurs.ENF]: TipusActivitat.INFERMERIA,
        [TipusRecurs.NPS]: TipusActivitat.NEUROPSICOLOGIA,
    };

    recursosActius = dadesRecursos.map(
        (r) => new Recurs(r.resource_id, r.nom, r.group_id as TipusRecurs, r.edifici, false)
    );
    const buscarRecurs = (id: string) => {
        const found = recursosActius.find((r) => r.getId() === id);
        if (!found) throw new Error(`Recurs desconegut: ${id}`);
        return found;
    };

    const especialistesLlista = recursosActius
        .filter((r) => tipusProfessional[r.getTipus()] !== undefined)
        .map((r, i) => {
            const esp = new Especialista(
                101 + i,
                r.getName(),
                `${r.getId().toLowerCase()}@hospital.cat`,
                tipusProfessional[r.getTipus()]!,
                [r]
            );
            registreEspecialistes.set(esp.getId(), esp);
            return esp;
        });

    const activitats = dadesActivitats.map((a) => {
        const grups = a.grups_simultanis.split(";") as TipusRecurs[];
        return new Activitat(
            num(a.activity_id),
            a.nom,
            a.nota,
            +a.durada_min,
            a.activity_id === "A04" ? 15 : 0,
            tipusProfessional[grups[0]] ?? TipusActivitat.IMATGE,
            grups,
            a.activity_id === "A03" ? 2 : ["A05", "A06"].includes(a.activity_id) ? 1 : 0
        );
    });
    const buscarActivitat = (id: string) => {
        const found = activitats.find((a) => a.getId() === num(id));
        if (!found) throw new Error(`Activitat desconeguda: ${id}`);
        return found;
    };

    protocolActiu = new Protocol(1, "NEURO-RUTA 02", 168);
    const visites = dadesVisites.map(
        (v, i) =>
            new Visita(
                i + 1,
                protocolActiu,
                v.nom,
                "",
                soa
                    .filter((a) => a[v.visit_id] === "X" || a[v.visit_id] === "O")
                    .map((a) => new ActivitatVisita(buscarActivitat(a.activity_id), a[v.visit_id] === "X")),
                [],
                +v.dia_min,
                +v.dia_max
            )
    );
    visites.forEach((v) => protocolActiu.afegirVisita(v));
    const buscarVisita = (id: string) => visites[dadesVisites.findIndex((v) => v.visit_id === id)];

    const pacientsLlista = dadesPacients.map((p) => {
        const pac = new Pacient(
            num(p.participant_id),
            p.participant_id,
            `${p.participant_id.toLowerCase()}@pacient.cat`,
            protocolActiu,
            yes(p.accepta_tau),
            yes(p.elegible_tau),
            []
        );
        registrePacients.set(pac.getId(), pac);
        return pac;
    });
    const buscarPacient = (id: string) => {
        const found = pacientsLlista.find((p) => p.getId() === num(id));
        if (!found) throw new Error(`Pacient desconegut: ${id}`);
        return found;
    };

    coordinador = new Coordinador(9001, "Coordinador Clínic", "coordinador@hospital.cat", pacientsLlista);

    disponibilitatsPacients = dadesPacients.map(
        (p) =>
            new DisponibilitatPacient(
                num(p.participant_id),
                parseData(p.d0_min),
                parseData(p.d0_max),
                parseData(p.d0_preferit),
                +p.max_min_actius_dia,
                yes(p.acompanyant_nps)
            )
    );

    const free = dadesCalendari.filter((r) => r.status === "FREE");
    for (const r of free) {
        const franja = new FranjaHoraria(parseData(r.data, r.inici), parseData(r.data, r.fi));
        gestor.afegirFranja("REC:" + r.resource_id, franja);
    }
    for (const r of dadesCalendari.filter((row) => row.status === "FREE" || row.status === "RESERVED")) {
        const esp = especialistesLlista.find((e) => e.getRecurs().some((rec) => rec.getId() === r.resource_id));
        if (esp) {
            gestor.afegirDisponibilitatEspecialista(esp, parseData(r.data, r.inici), parseData(r.data, r.fi));
        }
    }

    for (const p of pacientsLlista) {
        const regles = disponibilitats.filter((r) => num(r.participant_id) === p.getId());
        for (let d = new Date(inici); d < fiHoritzo; d.setDate(d.getDate() + 1)) {
            const diaSetmana = d.getDay() || 7;
            const dStr = diaISO(d);
            for (const r of regles) {
                if (+r.dia_setmana_iso === diaSetmana) {
                    gestor.afegirDisponibilitatPacient(p, parseData(dStr, r.inici), parseData(dStr, r.fi));
                }
            }
        }
    }

    citesInicials = dadesInicials.map((c) => {
        const rs = c.resource_ids.split(";").map(buscarRecurs);
        const esp = especialistesLlista.find((e) => e.getRecurs().some((r) => rs.some((x) => x.getId() === r.getId()))) ?? null;
        return new Cita(
            num(c.appointment_id),
            buscarPacient(c.participant_id),
            esp,
            buscarActivitat(c.activity_id),
            buscarVisita(c.visit_id),
            rs,
            parseData(c.data, c.inici),
            EstatCita.CONFIRMADA
        );
    });

    nextId = 1000;
    executarPlanificacio();
}

function serialitzarFranja(f: FranjaHoraria) {
    return {
        inici: f.getInici().toISOString(),
        fi: f.getFi().toISOString(),
        duradaMinuts: f.getDuradaMinuts(),
        usuaris: f.getUsuaris().map((u: Usuari) => ({
            id: u.getId(),
            name: u.getName(),
            rol: u instanceof Pacient ? "pacient" : "especialista",
        })),
    };
}

function construirLlistaPublicaUsuaris() {
    // Només retornem dades mínimes de selecció; mai correus ni dades clíniques sense autenticació
    return {
        pacients: Array.from(registrePacients.values()).map((p) => ({
            id: p.getId(),
            name: p.getName(),
        })),
        especialistes: Array.from(registreEspecialistes.values()).map((e) => ({
            id: e.getId(),
            name: e.getName(),
            especialitat: e.getEspecialistaDe(),
        })),
    };
}

function construirEstatCompletCoordinador(duradaMinima: number) {
    const matriuRaw = gestor.construirMatriuInterseccions(duradaMinima);
    const interseccions = gestor.obtenirTotesLesInterseccions(duradaMinima).map(serialitzarFranja);
    const estadistiques = gestor.obtenirEstadistiquesMatriu(duradaMinima);

    const matriu: Record<number, Record<number, ReturnType<typeof serialitzarFranja>[]>> = {};
    for (const [pacientId, fila] of matriuRaw.entries()) {
        matriu[pacientId] = {};
        for (const [especialistaId, franges] of fila.entries()) {
            matriu[pacientId][especialistaId] = franges.map(serialitzarFranja);
        }
    }

    const pacients = Array.from(registrePacients.values()).map((p) => ({
        id: p.getId(),
        name: p.getName(),
        email: p.getEmail(),
        franges: gestor.obtenirFrangesPacient(p.getId()).map(serialitzarFranja),
    }));

    const especialistes = Array.from(registreEspecialistes.values()).map((e) => ({
        id: e.getId(),
        name: e.getName(),
        email: e.getEmail(),
        especialitat: e.getEspecialistaDe(),
        franges: gestor.obtenirFrangesEspecialista(e.getId()).map(serialitzarFranja),
    }));

    if (!ultimaPlanificacio) {
        executarPlanificacio();
    }

    return {
        rol: "coordinador" as const,
        usuari: {
            id: coordinador.getId(),
            name: coordinador.getName(),
            email: coordinador.getEmail(),
        },
        pacients,
        especialistes,
        interseccions,
        matriu,
        estadistiques,
        planificacio: ultimaPlanificacio,
    };
}

function crearSessio(rol: RolUsuari, usuariId: number, name: string, especialitat?: string): SessionInfo {
    const token = crypto.randomBytes(24).toString("hex");
    const info: SessionInfo = { token, rol, usuariId, name, especialitat };
    sessions.set(token, info);
    return info;
}

function obtenirSessio(req: http.IncomingMessage): SessionInfo | null {
    const authHeader = req.headers["authorization"];
    if (!authHeader || typeof authHeader !== "string") {
        return null;
    }
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
        return null;
    }
    return sessions.get(match[1].trim()) ?? null;
}

function verificarPasscodeCoordinador(passcode: string): boolean {
    const expected = Buffer.from(COORDINATOR_PASSCODE, "utf8");
    const provided = Buffer.from(passcode, "utf8");
    if (expected.length !== provided.length) {
        return false;
    }
    return crypto.timingSafeEqual(expected, provided);
}

function llegirBodyJson(req: http.IncomingMessage): Promise<Record<string, unknown>> {
    return new Promise((resolve, reject) => {
        const chunks: Buffer[] = [];
        req.on("data", (c: Buffer) => chunks.push(c));
        req.on("end", () => {
            try {
                const raw = Buffer.concat(chunks).toString("utf8");
                resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
            } catch (err) {
                reject(err);
            }
        });
        req.on("error", reject);
    });
}

function enviarJson(res: http.ServerResponse, status: number, payload: unknown): void {
    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
    });
    res.end(JSON.stringify(payload));
}

function resoldreDemoHtml(): string | null {
    const candidates = [
        path.resolve(__dirname, "disponibilitat/demo.html"),
        path.resolve(process.cwd(), "backend/src/disponibilitat/demo.html"),
    ];
    for (const candidate of candidates) {
        if (fs.existsSync(candidate)) {
            return candidate;
        }
    }
    return null;
}

carregarExemple();

const server = http.createServer(async (req, res) => {
    try {
        if (req.method === "OPTIONS") {
            res.writeHead(204, {
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
                "Access-Control-Allow-Headers": "Content-Type, Authorization",
            });
            res.end();
            return;
        }

        const url = new URL(req.url || "/", `http://localhost:${PORT}`);

        if (req.method === "GET" && url.pathname === "/api/health") {
            enviarJson(res, 200, { ok: true, port: PORT, datasetMode });
            return;
        }

        if (req.method === "GET" && url.pathname === "/") {
            const htmlPath = resoldreDemoHtml();
            if (htmlPath) {
                res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
                res.end(fs.readFileSync(htmlPath, "utf8"));
            } else {
                enviarJson(res, 200, { service: "bitsxlamarato-backend", ok: true });
            }
            return;
        }

        // Llista mínima per al selector d'accés (sense dades sensibles)
        if (req.method === "GET" && url.pathname === "/api/usuaris") {
            enviarJson(res, 200, construirLlistaPublicaUsuaris());
            return;
        }

        // Autenticació i emissió de token de sessió
        if (req.method === "POST" && url.pathname === "/api/auth/login") {
            const body = await llegirBodyJson(req);
            const rol = String(body.rol || "");

            if (rol === "coordinador") {
                const passcode = String(body.passcode || "");
                if (!verificarPasscodeCoordinador(passcode)) {
                    enviarJson(res, 401, { error: "Codi d'accés de coordinador incorrecte." });
                    return;
                }
                const session = crearSessio("coordinador", coordinador.getId(), coordinador.getName());
                enviarJson(res, 200, session);
                return;
            }

            if (rol === "pacient") {
                const usuariId = Number(body.usuariId);
                const pacient = registrePacients.get(usuariId);
                if (!pacient) {
                    enviarJson(res, 404, { error: "Pacient no trobat." });
                    return;
                }
                const session = crearSessio("pacient", pacient.getId(), pacient.getName());
                enviarJson(res, 200, session);
                return;
            }

            if (rol === "especialista") {
                const usuariId = Number(body.usuariId);
                const especialista = registreEspecialistes.get(usuariId);
                if (!especialista) {
                    enviarJson(res, 404, { error: "Especialista no trobat." });
                    return;
                }
                const session = crearSessio(
                    "especialista",
                    especialista.getId(),
                    especialista.getName(),
                    especialista.getEspecialistaDe()
                );
                enviarJson(res, 200, session);
                return;
            }

            enviarJson(res, 400, { error: "Rol invàlid." });
            return;
        }

        if (req.method === "POST" && url.pathname === "/api/auth/logout") {
            const session = obtenirSessio(req);
            if (session) {
                sessions.delete(session.token);
            }
            enviarJson(res, 200, { ok: true });
            return;
        }

        if (req.method === "GET" && url.pathname === "/api/auth/me") {
            const session = obtenirSessio(req);
            if (!session) {
                enviarJson(res, 401, { error: "Sessió no vàlida o expirada." });
                return;
            }
            enviarJson(res, 200, session);
            return;
        }

        if (req.method === "POST" && url.pathname === "/api/usuari") {
            const body = await llegirBodyJson(req);
            const nom = String(body.nom || "").trim();
            const rol = String(body.rol || "");
            if (!nom) {
                enviarJson(res, 400, { error: "El nom és obligatori." });
                return;
            }
            if (rol === "pacient") {
                const p = afegirDisponibilitatPacientSiCal(nom, false, false);
                disponibilitatsPacients.push(
                    new DisponibilitatPacient(
                        p.getId(),
                        iniciPlanificacioActiu,
                        new Date(iniciPlanificacioActiu.getFullYear(), iniciPlanificacioActiu.getMonth(), iniciPlanificacioActiu.getDate() + 14),
                        new Date(iniciPlanificacioActiu.getFullYear(), iniciPlanificacioActiu.getMonth(), iniciPlanificacioActiu.getDate() + 2),
                        240,
                        false
                    )
                );
                executarPlanificacio();
                const session = crearSessio("pacient", p.getId(), p.getName());
                enviarJson(res, 201, { ...session, email: p.getEmail() });
                return;
            }
            if (rol === "especialista") {
                const e = crearEspecialistaIntern(nom);
                executarPlanificacio();
                const session = crearSessio("especialista", e.getId(), e.getName(), e.getEspecialistaDe());
                enviarJson(res, 201, { ...session, email: e.getEmail() });
                return;
            }
            enviarJson(res, 403, { error: "Només es poden crear perfils de pacient o especialista." });
            return;
        }

        // A partir d'aquí, totes les rutes de dades requereixen sessió autenticada
        const session = obtenirSessio(req);
        if (!session) {
            enviarJson(res, 401, { error: "Accés protegit: inicia sessió per consultar o modificar dades." });
            return;
        }

        if (req.method === "GET" && url.pathname === "/api/estat") {
            if (session.rol === "pacient") {
                const pacient = registrePacients.get(session.usuariId);
                if (!pacient) {
                    enviarJson(res, 404, { error: "Pacient no trobat." });
                    return;
                }
                const franges = gestor.obtenirFrangesPacient(pacient.getId()).map(serialitzarFranja);
                const cites = (ultimaPlanificacio?.cites ?? [])
                    .filter((c) => c.pacientId === pacient.getId())
                    .sort((a, b) => new Date(a.inici).getTime() - new Date(b.inici).getTime());

                enviarJson(res, 200, {
                    rol: "pacient",
                    usuari: {
                        id: pacient.getId(),
                        name: pacient.getName(),
                        email: pacient.getEmail(),
                    },
                    franges,
                    cites,
                });
                return;
            }

            if (session.rol === "especialista") {
                const especialista = registreEspecialistes.get(session.usuariId);
                if (!especialista) {
                    enviarJson(res, 404, { error: "Especialista no trobat." });
                    return;
                }
                const franges = gestor.obtenirFrangesEspecialista(especialista.getId()).map(serialitzarFranja);
                enviarJson(res, 200, {
                    rol: "especialista",
                    usuari: {
                        id: especialista.getId(),
                        name: especialista.getName(),
                        email: especialista.getEmail(),
                        especialitat: especialista.getEspecialistaDe(),
                    },
                    franges,
                });
                return;
            }

            // Només el coordinador pot accedir a totes les dades globals
            const duradaMinima = Number(url.searchParams.get("duradaMinima") || 0);
            enviarJson(res, 200, construirEstatCompletCoordinador(duradaMinima));
            return;
        }

        if ((req.method === "POST" || req.method === "DELETE") && url.pathname === "/api/disponibilitat") {
            const body = await llegirBodyJson(req);
            const targetId = body.usuariId !== undefined ? Number(body.usuariId) : session.usuariId;

            if (session.rol !== "coordinador" && targetId !== session.usuariId) {
                enviarJson(res, 403, { error: "No tens permisos per modificar la disponibilitat d'un altre usuari." });
                return;
            }

            const inici = new Date(String(body.inici));
            const fi = new Date(String(body.fi));

            const usuari: Usuari | undefined =
                session.rol === "pacient"
                    ? registrePacients.get(targetId)
                    : session.rol === "especialista"
                      ? registreEspecialistes.get(targetId)
                      : registrePacients.get(targetId) ?? registreEspecialistes.get(targetId);

            if (!usuari) {
                enviarJson(res, 404, { error: "Usuari no trobat." });
                return;
            }

            if (req.method === "POST") {
                gestor.afegirDisponibilitat(usuari, inici, fi);
            } else {
                gestor.eliminarDisponibilitat(usuari, inici, fi);
            }

            executarPlanificacio();
            enviarJson(res, 200, { ok: true });
            return;
        }

        if (req.method === "POST" && url.pathname === "/api/indisponibilitat") {
            const body = await llegirBodyJson(req);
            const targetId = body.usuariId !== undefined ? Number(body.usuariId) : session.usuariId;

            if (session.rol !== "coordinador" && targetId !== session.usuariId) {
                enviarJson(res, 403, { error: "No tens permisos per bloquejar franges d'un altre usuari." });
                return;
            }

            const inici = new Date(String(body.inici));
            const fi = new Date(String(body.fi));

            const usuari: Usuari | undefined =
                session.rol === "pacient"
                    ? registrePacients.get(targetId)
                    : session.rol === "especialista"
                      ? registreEspecialistes.get(targetId)
                      : registrePacients.get(targetId) ?? registreEspecialistes.get(targetId);

            if (!usuari) {
                enviarJson(res, 404, { error: "Usuari no trobat." });
                return;
            }

            gestor.afegirIndisponibilitat(usuari, inici, fi);
            executarPlanificacio();
            enviarJson(res, 200, { ok: true });
            return;
        }

        // Rutes exclusives del coordinador
        if (url.pathname.startsWith("/api/coordinador") || url.pathname === "/api/exemple" || url.pathname === "/api/reset") {
            if (session.rol !== "coordinador") {
                enviarJson(res, 403, { error: "Accés denegat: només el coordinador pot accedir a totes les dades i opcions de planificació." });
                return;
            }

            if (req.method === "GET" && url.pathname === "/api/coordinador/planificacio") {
                const duradaMinima = Number(url.searchParams.get("duradaMinima") || 0);
                enviarJson(res, 200, construirEstatCompletCoordinador(duradaMinima));
                return;
            }

            if (req.method === "POST" && url.pathname === "/api/coordinador/planificar") {
                const plan = executarPlanificacio();
                enviarJson(res, 200, { ok: true, planificacio: plan });
                return;
            }

            if (req.method === "POST" && url.pathname === "/api/coordinador/dataset-greedy") {
                carregarDatasetNeuroRuta();
                const duradaMinima = Number(url.searchParams.get("duradaMinima") || 0);
                enviarJson(res, 200, construirEstatCompletCoordinador(duradaMinima));
                return;
            }

            if (req.method === "POST" && url.pathname === "/api/exemple") {
                carregarExemple();
                const duradaMinima = Number(url.searchParams.get("duradaMinima") || 0);
                enviarJson(res, 200, construirEstatCompletCoordinador(duradaMinima));
                return;
            }

            if (req.method === "POST" && url.pathname === "/api/reset") {
                gestor = new GestorDisponibilitats(new Date(2026, 0, 1), new Date(2028, 0, 1));
                registrePacients.clear();
                registreEspecialistes.clear();
                disponibilitatsPacients = [];
                citesInicials = [];
                coordinador = new Coordinador(9001, "Coordinador Clínic", "coordinador@hospital.cat", []);
                ultimaPlanificacio = null;
                nextId = 1;
                enviarJson(res, 200, { ok: true });
                return;
            }
        }

        enviarJson(res, 404, { error: "Ruta no trobada." });
    } catch (err) {
        const message = err instanceof Error ? err.message : "Error intern";
        enviarJson(res, 400, { error: message });
    }
});

server.listen(PORT, () => {
    console.log(`Backend API disponible a http://localhost:${PORT}`);
    console.log(`Accés Coordinador protegit amb codi: ${COORDINATOR_PASSCODE}`);
});
