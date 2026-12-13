import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { GestorDisponibilitats } from "./disponibilitat/GestorDisponibilitats";
import { FranjaHoraria } from "./disponibilitat/FranjaHoraria";
import { Pacient } from "./domain/Pacient";
import { Especialista } from "./domain/Especialista";
import { Protocol } from "./domain/Protocol";
import { TipusActivitat } from "./domain/TipusActivitats";
import { Usuari } from "./domain/Usuari";

const PORT = Number(process.env.PORT || 3005);

interface CitaResumen {
    id: string;
    pacientId: number;
    especialistaId: number;
    especialistaNom: string;
    especialitat: string;
    activitat: string;
    inici: string;
    duradaMinuts: number;
    sala: string;
    estat: "PROGRAMADA" | "PENDENT";
}

function crearGestor(): GestorDisponibilitats {
    return new GestorDisponibilitats(new Date(2026, 0, 1), new Date(2028, 0, 1));
}

let gestor = crearGestor();
const registrePacients = new Map<number, Pacient>();
const registreEspecialistes = new Map<number, Especialista>();
let registreCites: CitaResumen[] = [];
let nextId = 1;

function dt(hora: number, minut: number = 0, dia: number = 15): Date {
    return new Date(2026, 11, dia, hora, minut, 0, 0);
}

function dtRelative(offsetDays: number, hora: number, minut: number = 0): Date {
    const base = new Date();
    return new Date(base.getFullYear(), base.getMonth(), base.getDate() + offsetDays, hora, minut, 0, 0);
}

function crearPacient(nom: string): Pacient {
    const id = nextId++;
    const protocol = new Protocol(1, "Protocol Base", 30);
    const pacient = new Pacient(
        id,
        nom,
        `${nom.toLowerCase().replace(/\s+/g, ".")}@pacient.cat`,
        protocol,
        false,
        false,
        []
    );
    registrePacients.set(id, pacient);
    return pacient;
}

function crearEspecialista(nom: string, tipus: TipusActivitat = TipusActivitat.NEUROLOGIA): Especialista {
    const id = nextId++;
    const especialista = new Especialista(
        id,
        nom,
        `${nom.toLowerCase().replace(/\s+/g, ".")}@hospital.cat`,
        tipus,
        []
    );
    registreEspecialistes.set(id, especialista);
    return especialista;
}

function carregarExemple(): void {
    gestor = crearGestor();
    registrePacients.clear();
    registreEspecialistes.clear();
    registreCites = [];
    nextId = 1;

    const anna = crearPacient("Anna");
    const marc = crearPacient("Marc");
    const laia = crearPacient("Laia");

    const draPuig = crearEspecialista("Dra. Puig", TipusActivitat.NEUROLOGIA);
    const drSoler = crearEspecialista("Dr. Soler", TipusActivitat.INFERMERIA);

    // Franges d'Anna (9:00-10:30 + 10:30-12:00 es fusionen en 9:00-12:00)
    gestor.afegirDisponibilitatPacient(anna, dt(9, 0), dt(10, 30));
    gestor.afegirDisponibilitatPacient(anna, dt(10, 30), dt(12, 0));
    gestor.afegirDisponibilitatPacient(anna, dt(15, 0), dt(17, 0));
    gestor.afegirDisponibilitatPacient(marc, dt(10, 0), dt(11, 0));
    gestor.afegirDisponibilitatPacient(laia, dt(18, 0), dt(20, 0));

    gestor.afegirDisponibilitatEspecialista(draPuig, dt(8, 30), dt(10, 30));
    gestor.afegirDisponibilitatEspecialista(draPuig, dt(16, 0), dt(17, 30));
    gestor.afegirDisponibilitatEspecialista(drSoler, dt(13, 0), dt(15, 30));

    registreCites = [
        {
            id: "c-1",
            pacientId: anna.getId(),
            especialistaId: draPuig.getId(),
            especialistaNom: draPuig.getName(),
            especialitat: draPuig.getEspecialistaDe(),
            activitat: "Evaluación neurológica",
            inici: dtRelative(0, 9, 30).toISOString(),
            duradaMinuts: 45,
            sala: "Sala 2",
            estat: "PROGRAMADA",
        },
        {
            id: "c-2",
            pacientId: anna.getId(),
            especialistaId: drSoler.getId(),
            especialistaNom: drSoler.getName(),
            especialitat: drSoler.getEspecialistaDe(),
            activitat: "Control de enfermería",
            inici: dtRelative(2, 15, 0).toISOString(),
            duradaMinuts: 30,
            sala: "Sala 4",
            estat: "PROGRAMADA",
        },
        {
            id: "c-3",
            pacientId: marc.getId(),
            especialistaId: draPuig.getId(),
            especialistaNom: draPuig.getName(),
            especialitat: draPuig.getEspecialistaDe(),
            activitat: "Visita de seguimiento",
            inici: dtRelative(1, 10, 15).toISOString(),
            duradaMinuts: 30,
            sala: "Sala 1",
            estat: "PROGRAMADA",
        },
        {
            id: "c-4",
            pacientId: laia.getId(),
            especialistaId: drSoler.getId(),
            especialistaNom: drSoler.getName(),
            especialitat: drSoler.getEspecialistaDe(),
            activitat: "Extracción y analítica",
            inici: dtRelative(3, 18, 0).toISOString(),
            duradaMinuts: 25,
            sala: "Sala 3",
            estat: "PENDENT",
        },
    ];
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

function construirLlistaUsuaris() {
    return {
        pacients: Array.from(registrePacients.values()).map((p) => ({
            id: p.getId(),
            name: p.getName(),
            email: p.getEmail(),
        })),
        especialistes: Array.from(registreEspecialistes.values()).map((e) => ({
            id: e.getId(),
            name: e.getName(),
            email: e.getEmail(),
            especialitat: e.getEspecialistaDe(),
        })),
    };
}

function construirEstatResposta(duradaMinima: number) {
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

    return {
        pacients,
        especialistes,
        interseccions,
        matriu,
        estadistiques,
    };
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
        "Access-Control-Allow-Headers": "Content-Type",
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
                "Access-Control-Allow-Headers": "Content-Type",
            });
            res.end();
            return;
        }

        const url = new URL(req.url || "/", `http://localhost:${PORT}`);

        if (req.method === "GET" && url.pathname === "/api/health") {
            enviarJson(res, 200, { ok: true, port: PORT });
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

        if (req.method === "GET" && url.pathname === "/api/usuaris") {
            enviarJson(res, 200, construirLlistaUsuaris());
            return;
        }

        if (req.method === "GET" && url.pathname === "/api/estat") {
            const rol = url.searchParams.get("rol");
            const usuariIdParam = url.searchParams.get("usuariId");

            if (rol === "pacient" && usuariIdParam) {
                const pacientId = Number(usuariIdParam);
                const pacient = registrePacients.get(pacientId);
                if (!pacient) {
                    enviarJson(res, 404, { error: "Pacient no trobat." });
                    return;
                }
                const franges = gestor.obtenirFrangesPacient(pacientId).map(serialitzarFranja);
                const cites = registreCites
                    .filter((c) => c.pacientId === pacientId)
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

            if (rol === "especialista" && usuariIdParam) {
                const especialistaId = Number(usuariIdParam);
                const especialista = registreEspecialistes.get(especialistaId);
                if (!especialista) {
                    enviarJson(res, 404, { error: "Especialista no trobat." });
                    return;
                }
                const franges = gestor.obtenirFrangesEspecialista(especialistaId).map(serialitzarFranja);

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

            const duradaMinima = Number(url.searchParams.get("duradaMinima") || 0);
            enviarJson(res, 200, construirEstatResposta(duradaMinima));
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
                const p = crearPacient(nom);
                enviarJson(res, 201, { id: p.getId(), name: p.getName(), email: p.getEmail(), rol });
                return;
            }
            if (rol === "especialista") {
                const e = crearEspecialista(nom);
                enviarJson(res, 201, {
                    id: e.getId(),
                    name: e.getName(),
                    email: e.getEmail(),
                    especialitat: e.getEspecialistaDe(),
                    rol,
                });
                return;
            }
            enviarJson(res, 400, { error: "Rol invàlid (ha de ser 'pacient' o 'especialista')." });
            return;
        }

        if ((req.method === "POST" || req.method === "DELETE") && url.pathname === "/api/disponibilitat") {
            const body = await llegirBodyJson(req);
            const usuariId = Number(body.usuariId);
            const inici = new Date(String(body.inici));
            const fi = new Date(String(body.fi));

            const usuari: Usuari | undefined =
                registrePacients.get(usuariId) ?? registreEspecialistes.get(usuariId);
            if (!usuari) {
                enviarJson(res, 404, { error: "Usuari no trobat." });
                return;
            }

            if (req.method === "POST") {
                gestor.afegirDisponibilitat(usuari, inici, fi);
            } else {
                gestor.eliminarDisponibilitat(usuari, inici, fi);
            }
            enviarJson(res, 200, { ok: true });
            return;
        }

        if (req.method === "POST" && url.pathname === "/api/indisponibilitat") {
            const body = await llegirBodyJson(req);
            const usuariId = Number(body.usuariId);
            const inici = new Date(String(body.inici));
            const fi = new Date(String(body.fi));

            const usuari: Usuari | undefined =
                registrePacients.get(usuariId) ?? registreEspecialistes.get(usuariId);
            if (!usuari) {
                enviarJson(res, 404, { error: "Usuari no trobat." });
                return;
            }

            gestor.afegirIndisponibilitat(usuari, inici, fi);
            enviarJson(res, 200, { ok: true });
            return;
        }

        if (req.method === "POST" && url.pathname === "/api/exemple") {
            carregarExemple();
            enviarJson(res, 200, { ok: true });
            return;
        }

        if (req.method === "POST" && url.pathname === "/api/reset") {
            gestor = crearGestor();
            registrePacients.clear();
            registreEspecialistes.clear();
            registreCites = [];
            nextId = 1;
            enviarJson(res, 200, { ok: true });
            return;
        }

        enviarJson(res, 404, { error: "Ruta no trobada." });
    } catch (err) {
        const message = err instanceof Error ? err.message : "Error intern";
        enviarJson(res, 400, { error: message });
    }
});

server.listen(PORT, () => {
    console.log(`Backend API disponible a http://localhost:${PORT}`);
});
