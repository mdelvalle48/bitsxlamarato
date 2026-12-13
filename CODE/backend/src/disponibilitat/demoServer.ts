import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { GestorDisponibilitats } from "./GestorDisponibilitats";
import { FranjaHoraria } from "./FranjaHoraria";
import { Pacient } from "../domain/Pacient";
import { Especialista } from "../domain/Especialista";
import { Protocol } from "../domain/Protocol";
import { TipusActivitat } from "../domain/TipusActivitats";
import { Usuari } from "../domain/Usuari";

const PORT = Number(process.env.PORT || 3005);

let gestor = new GestorDisponibilitats();
const registrePacients = new Map<number, Pacient>();
const registreEspecialistes = new Map<number, Especialista>();
let nextId = 1;

function dt(hora: number, minut: number = 0, dia: number = 15): Date {
    return new Date(2026, 11, dia, hora, minut, 0, 0);
}

function crearPacient(nom: string): Pacient {
    const id = nextId++;
    const protocol = new Protocol(1, "Protocol Base", 30);
    const p = new Pacient(
        id,
        nom,
        `${nom.toLowerCase().replace(/\s+/g, ".")}@pacient.cat`,
        protocol,
        false,
        false,
        []
    );
    registrePacients.set(id, p);
    return p;
}

function crearEspecialista(nom: string, tipus: TipusActivitat = TipusActivitat.NEUROLOGIA): Especialista {
    const id = nextId++;
    const e = new Especialista(id, nom, `${nom.toLowerCase().replace(/\s+/g, ".")}@hospital.cat`, tipus, []);
    registreEspecialistes.set(id, e);
    return e;
}

function carregarExemple(): void {
    gestor = new GestorDisponibilitats();
    registrePacients.clear();
    registreEspecialistes.clear();
    nextId = 1;

    const anna = crearPacient("Anna");
    const marc = crearPacient("Marc");
    const laia = crearPacient("Laia");

    const draPuig = crearEspecialista("Dra. Puig", TipusActivitat.NEUROLOGIA);
    const drSoler = crearEspecialista("Dr. Soler", TipusActivitat.INFERMERIA);

    // Disponibilitats Pacients (inclou solapament que es fusiona per Anna)
    gestor.afegirDisponibilitatPacient(anna, dt(9, 0), dt(10, 30));
    gestor.afegirDisponibilitatPacient(anna, dt(10, 30), dt(12, 0));
    gestor.afegirDisponibilitatPacient(anna, dt(15, 0), dt(17, 0));
    gestor.afegirDisponibilitatPacient(marc, dt(10, 0), dt(11, 0));
    gestor.afegirDisponibilitatPacient(laia, dt(18, 0), dt(20, 0));

    // Disponibilitats Especialistes
    gestor.afegirDisponibilitatEspecialista(draPuig, dt(8, 30), dt(10, 30));
    gestor.afegirDisponibilitatEspecialista(draPuig, dt(16, 0), dt(17, 30));
    gestor.afegirDisponibilitatEspecialista(drSoler, dt(13, 0), dt(15, 30));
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
        franges: gestor.obtenirFrangesPacient(p.getId()).map(serialitzarFranja),
    }));

    const especialistes = Array.from(registreEspecialistes.values()).map((e) => ({
        id: e.getId(),
        name: e.getName(),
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
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(payload));
}

function resoldreDemoHtml(): string {
    const localPath = path.resolve(__dirname, "demo.html");
    if (fs.existsSync(localPath)) {
        return localPath;
    }
    return path.resolve(process.cwd(), "backend/src/disponibilitat/demo.html");
}

carregarExemple();

const server = http.createServer(async (req, res) => {
    try {
        const url = new URL(req.url || "/", `http://localhost:${PORT}`);

        if (req.method === "GET" && url.pathname === "/") {
            const html = fs.readFileSync(resoldreDemoHtml(), "utf8");
            res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
            res.end(html);
            return;
        }

        if (req.method === "GET" && url.pathname === "/api/estat") {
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
                enviarJson(res, 201, { id: p.getId(), name: p.getName(), rol });
                return;
            }
            if (rol === "especialista") {
                const e = crearEspecialista(nom);
                enviarJson(res, 201, { id: e.getId(), name: e.getName(), rol });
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

        if (req.method === "POST" && url.pathname === "/api/exemple") {
            carregarExemple();
            enviarJson(res, 200, { ok: true });
            return;
        }

        if (req.method === "POST" && url.pathname === "/api/reset") {
            gestor = new GestorDisponibilitats();
            registrePacients.clear();
            registreEspecialistes.clear();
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
    console.log(`Simulador de disponibilitats disponible a http://localhost:${PORT}`);
});
