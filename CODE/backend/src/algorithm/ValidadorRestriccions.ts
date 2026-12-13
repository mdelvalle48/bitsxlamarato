import { Activitat } from "../domain/Activitat";
import { Cita } from "../domain/Cita";
import { EstatCita } from "../domain/EstatCita";
import { Pacient } from "../domain/Pacient";
import { Protocol } from "../domain/Protocol";
import { Recurs } from "../domain/Recurs";
import { Requisit } from "../domain/Requisit";
import { TipusRecurs } from "../domain/TipusRecurs";
import { TipusRequisit } from "../domain/TipusRequisit";
import { Visita } from "../domain/Visita";
import { disponibilitatPactient as DisponibilitatPacient } from "../disponibilitat/DisponibilitatPacient";
import { GestorDisponibilitats } from "../disponibilitat/GestorDisponibilitats";

// IDs numèrics reals del vostre importador (no necessàriament 1..10).
export interface IdsNeuroRuta {
    A01: number; A02: number; A03: number; A04: number; A05: number;
    A06: number; A07: number; A08: number; A09: number; A10: number;
    S: number; B: number; W8: number; W16: number;
}

export interface ContextValidacio {
    gestor: GestorDisponibilitats;
    cites: Cita[]; // existents i ja proposades, sense la candidata
    disponibilitat: DisponibilitatPacient;
    d0: Date; // D0 candidat, fix per a tota aquesta prova de planificació
    ids: IdsNeuroRuta;
    iniciPlanificacio: Date; // dataset: 2027-01-31 00:00 Europe/Madrid
}

export type ResultatValidacio = { valid: boolean; motiu?: string };
const ok = (): ResultatValidacio => ({ valid: true });
const error = (motiu: string): ResultatValidacio => ({ valid: false, motiu });
const MINUT = 60_000;
const PREPARACIO = 10;
const grupsProfessionals = new Set<TipusRecurs>([
    TipusRecurs.NEU, TipusRecurs.ENF, TipusRecurs.NPS,
    TipusRecurs.PET, TipusRecurs.RM
]);

// Executeu el backend amb TZ=Europe/Madrid. Les dates han de ser locals.
function dia(data: Date): Date {
    const d = new Date(data.getTime());
    d.setHours(0, 0, 0, 0);
    return d;
}
function sumarDies(data: Date, dies: number): Date {
    const d = dia(data);
    d.setDate(d.getDate() + dies);
    return d;
}
function mateixDia(a: Date, b: Date): boolean {
    return dia(a).getTime() === dia(b).getTime();
}
function sumarMinuts(data: Date, minuts: number): Date {
    return new Date(data.getTime() + minuts * MINUT);
}
function activa(c: Cita): boolean {
    return c.getEstat() !== EstatCita.CANCELADA;
}
function citesPacient(cita: Cita, cites: Cita[]): Cita[] {
    return cites.filter(c => activa(c) &&
        c.getPacient().getId() === cita.getPacient().getId());
}
export function buscarCita(cites: Cita[], pacientId: number,
    visitaId: number, activitatId: number): Cita | undefined {
    return cites.find(c => activa(c) && c.getPacient().getId() === pacientId &&
        c.getVisita().getId() === visitaId && c.getActivitat().getId() === activitatId);
}

// R06: en aquest SoA l'única activitat condicional és A07.
export function activitatAplicable(pacient: Pacient, visita: Visita,
    activitat: Activitat, ids: IdsNeuroRuta): boolean {
    const associada = visita.getActivitatsAssociades().find(a =>
        a.getActivitat().getId() === activitat.getId());
    if (!associada) return false;
    if (activitat.getId() === ids.A07) {
        return pacient.getAcceptaTau() && pacient.getElegibleTau();
    }
    return associada.isObligatori();
}

// R02: finestra inclusiva en dies naturals; final exclusiu a mitjanit.
export function dinsFinestra(cita: Cita, ctx: ContextValidacio): boolean {
    const d0 = dia(ctx.d0);
    if (d0 < dia(ctx.disponibilitat.getD0Min()) ||
        d0 > dia(ctx.disponibilitat.getD0Max())) return false;
    const visita = cita.getVisita();
    const inici = cita.getDataHoraInici();
    const fi = cita.getDataHoraFi();
    const min = sumarDies(d0, visita.getDiaMin());
    const maxExclusiu = sumarDies(d0, visita.getDiaMax() + 1);
    if (!(inici >= min && fi <= maxExclusiu && inici < fi)) return false;
    if (visita.getId() === ctx.ids.B && cita.getActivitat().getId() === ctx.ids.A09) {
        return mateixDia(inici, d0);
    }
    return true;
}

// R04/R05/R09: informes previstos, no certificació clínica real.
export function dataResultatDisponible(cita: Cita): Date {
    const dies = cita.getActivitat().getDiesEsperaResultats();
    const fi = cita.getDataHoraFi();
    if (dies <= 0) return fi;
    const data = sumarDies(fi, dies);
    data.setHours(8, 0, 0, 0);
    return data;
}
export function resultatDisponible(origen: Cita, iniciDesti: Date): boolean {
    return activa(origen) && dataResultatDisponible(origen) <= iniciDesti;
}

function satisfet(requisit: Requisit, origen: Cita, desti: Cita): boolean {
    switch (requisit.getTipus()) {
        case TipusRequisit.ACTIVITAT_COMPLETADA:
            return origen.getDataHoraFi() <= desti.getDataHoraInici();
        case TipusRequisit.RESULTAT_DISPONIBLE:
            return resultatDisponible(origen, desti.getDataHoraInici());
        case TipusRequisit.DIES_DIFERENTS:
            return !mateixDia(origen.getDataHoraInici(), desti.getDataHoraInici());
        default: return false;
    }
}

// R01/R03/R04/R05/R06: comprova tant entrades com dependents ja assignades.
export function compleixRequisits(cita: Cita, cites: Cita[], ids: IdsNeuroRuta): ResultatValidacio {
    const pacient = cita.getPacient();
    const visites = pacient.getProtocol().getVisitas();
    const vId = cita.getVisita().getId();
    const aId = cita.getActivitat().getId();
    for (const propietaria of visites) {
        for (const req of propietaria.getRequisits()) {
            const vo = req.getVisitaOrigenId() ?? propietaria.getId();
            const vd = req.getVisitaDestiId() ?? propietaria.getId();
            const ao = req.getActivitatOrigen().getId();
            const ad = req.getActivitatDesti().getId();
            const esOrigen = vo === vId && ao === aId;
            const esDesti = vd === vId && ad === aId;
            if (!esOrigen && !esDesti) continue;
            const visitaOrigen = visites.find(v => v.getId() === vo);
            const visitaDesti = visites.find(v => v.getId() === vd);
            if (!visitaOrigen || !visitaDesti) return error("Requisit amb visita desconeguda");
            // En NEURO-RUTA, les arestes del tau només s'activen si el tau és aplicable.
            if ((ao === ids.A07 && !activitatAplicable(pacient, visitaOrigen, req.getActivitatOrigen(), ids)) ||
                (ad === ids.A07 && !activitatAplicable(pacient, visitaDesti, req.getActivitatDesti(), ids))) continue;
            const origen = esOrigen ? cita : buscarCita(cites, pacient.getId(), vo, ao);
            const desti = esDesti ? cita : buscarCita(cites, pacient.getId(), vd, ad);
            // Dies diferents és una incompatibilitat simètrica, no una precedència.
            if (esDesti && !origen && req.getTipus() !== TipusRequisit.DIES_DIFERENTS) {
                return error(`Falta programar ${req.getActivitatOrigen().getName()} a ${visitaOrigen.getName()}`);
            }
            if (origen && desti && !satisfet(req, origen, desti)) {
                return error(`Requisit incomplert: ${origen.getActivitat().getName()} → ${desti.getActivitat().getName()}`);
            }
        }
    }
    return ok();
}

// R12: les visites han d'arribar ordenades segons el SoA.
export function visitaAnteriorTancada(cita: Cita, cites: Cita[], ids: IdsNeuroRuta): boolean {
    const visites = cita.getPacient().getProtocol().getVisitas();
    const index = visites.findIndex(v => v.getId() === cita.getVisita().getId());
    if (index < 0) return false;
    for (let i = 0; i < index; i++) {
        const tancament = buscarCita(cites, cita.getPacient().getId(), visites[i].getId(), ids.A10);
        if (!tancament || tancament.getDataHoraFi() > cita.getDataHoraInici()) return false;
    }
    // També respecta cites futures que ja eren confirmades.
    for (const altra of citesPacient(cita, cites)) {
        const j = visites.findIndex(v => v.getId() === altra.getVisita().getId());
        if (j < 0) return false;
        if (j < index && altra.getDataHoraFi() > cita.getDataHoraInici()) return false;
        if (j > index && cita.getDataHoraFi() > altra.getDataHoraInici()) return false;
    }
    return true;
}

// R08: només durada activa, no descansos ni preparació.
export function compleixLimitDiari(cita: Cita, cites: Cita[], maxMinActiusDia: number): boolean {
    const minuts = citesPacient(cita, cites)
        .filter(c => mateixDia(c.getDataHoraInici(), cita.getDataHoraInici()))
        .reduce((total, c) => total + c.getActivitat().getDurada(), cita.getActivitat().getDurada());
    return minuts <= maxMinActiusDia;
}

function sala(cita: Cita): Recurs | undefined {
    return cita.getRecursos().find(r => !grupsProfessionals.has(r.getTipus()));
}
function minutsTrasllat(a: Cita, b: Cita): number {
    const sa = sala(a), sb = sala(b);
    if (!sa || !sb) return 15; // conservador; el SoA exigeix sempre un espai
    if (sa.getId() === sb.getId()) return 0;
    return sa.getEdifici() === sb.getEdifici() ? 5 : 15;
}
// R07/R08: comprova abans I després, perquè el greedy pot inserir cites al mig.
export function compleixDescans(cita: Cita, cites: Cita[]): boolean {
    for (const altra of citesPacient(cita, cites)) {
        const [abans, despres] = altra.getDataHoraInici() <= cita.getDataHoraInici()
            ? [altra, cita] : [cita, altra];
        if (abans.getDataHoraFi() > despres.getDataHoraInici()) return false;
        const marge = Math.max(abans.getActivitat().getDescansPosterior(), minutsTrasllat(abans, despres));
        if (sumarMinuts(abans.getDataHoraFi(), marge) > despres.getDataHoraInici()) return false;
    }
    return true;
}

// R07: exactament un recurs per grup; el professional no es reserva dos cops.
export function recursosCompatibles(cita: Cita, gestor: GestorDisponibilitats, comprovarCalendariRecursos = true): ResultatValidacio {
    const necessaris = [...cita.getActivitat().getRecursosNecessaris()];
    const recursos = cita.getRecursos();
    if (recursos.length !== necessaris.length || new Set(recursos.map(r => r.getId())).size !== recursos.length) {
        return error("Nombre de recursos incorrecte o recurs duplicat");
    }
    for (const recurs of recursos) {
        const pos = necessaris.indexOf(recurs.getTipus());
        if (pos < 0) return error(`Grup de recurs incompatible: ${recurs.getTipus()}`);
        necessaris.splice(pos, 1);
    }
    const professional = recursos.find(r => grupsProfessionals.has(r.getTipus()));
    const especialista = cita.getEspecialista();
    if (!professional) return error("Falta recurs professional");
    const imatge = professional.getTipus() === TipusRecurs.PET || professional.getTipus() === TipusRecurs.RM;
    if (imatge) {
        if (especialista !== null) return error("PET/RM ja inclouen el personal tècnic");
    } else if (!especialista || !especialista.getActive() ||
        !especialista.getRecurs().some(r => r.getId() === professional.getId()) ||
        especialista.getEspecialistaDe() !== cita.getActivitat().getTipus()) {
        return error("Especialista incompatible amb el recurs professional");
    }
    const fiReserva = sumarMinuts(cita.getDataHoraFi(), PREPARACIO);
    if (especialista) {
        const franges = gestor.obtenirFrangesEspecialista(especialista.getId());
        // Si el professional té calendari propi, també ha de coincidir.
        if (gestor.teCalendariEspecialista(especialista.getId()) && !franges.some(f => f.conteInterval(cita.getDataHoraInici(), fiReserva))) {
            return error("Especialista no disponible");
        }
    }
    for (const recurs of recursos) {
        if (comprovarCalendariRecursos && !gestor.estaDisponible("REC:" + recurs.getId(), cita.getDataHoraInici(), fiReserva)) {
            return error(`Recurs no disponible: ${recurs.getId()}`);
        }
    }
    return ok();
}

// R09: per al dataset l'acompanyant comparteix les franges del pacient.
export function pacientDisponible(cita: Cita, gestor: GestorDisponibilitats): boolean {
    return gestor.obtenirFrangesPacient(cita.getPacient().getId()).some(f =>
        f.conteInterval(cita.getDataHoraInici(), cita.getDataHoraFi()));
}

// Validació d'una NOVA candidata, abans de reservar res.
export function validarCita(cita: Cita, ctx: ContextValidacio): ResultatValidacio {
    const pacient = cita.getPacient();
    const visita = cita.getVisita();
    const activitat = cita.getActivitat();
    const inici = cita.getDataHoraInici(), fi = cita.getDataHoraFi();
    if (!activa(cita) || !pacient.getActive() || ctx.disponibilitat.getIdPacient() !== pacient.getId())
        return error("Pacient o cita no aplicable");
    if (![inici, fi, ctx.d0, ctx.iniciPlanificacio, ctx.disponibilitat.getD0Min(), ctx.disponibilitat.getD0Max()].every(d => Number.isFinite(d.getTime())) ||
        inici >= fi || inici < ctx.iniciPlanificacio || !mateixDia(inici, new Date(fi.getTime() - 1)))
        return error("Interval no vàlid o anterior a l'inici de planificació");
    if (!pacient.getProtocol().getVisitas().some(v => v.getId() === visita.getId())) return error("Visita aliena al protocol");
    if (!activitatAplicable(pacient, visita, activitat, ctx.ids)) return error("Activitat no aplicable");
    if (buscarCita(ctx.cites, pacient.getId(), visita.getId(), activitat.getId())) return error("Activitat ja assignada");
    if (!dinsFinestra(cita, ctx)) return error("Fora de finestra o D0 no vàlid");
    const requisits = compleixRequisits(cita, ctx.cites, ctx.ids);
    if (!requisits.valid) return requisits;
    if (!visitaAnteriorTancada(cita, ctx.cites, ctx.ids)) return error("Visita anterior pendent o ordre incorrecte");
    if (!pacientDisponible(cita, ctx.gestor)) return error("Pacient/acompanyant no disponible");
    if (!compleixLimitDiari(cita, ctx.cites, ctx.disponibilitat.getMaxMinActiusDia())) return error("Límit diari de minuts actius superat");
    if (!compleixDescans(cita, ctx.cites)) return error("Solapament, descans o trasllat insuficient");
    const recursos = recursosCompatibles(cita, ctx.gestor);
    if (!recursos.valid) return recursos;
    if (conflicteRecursos(cita, ctx.cites)) return error("Recurs o especialista ja reservat");
    return ok();
}

// Carrega les dependències de NEURO-RUTA 02 a les visites del model.
// Cridar UNA vegada en crear el protocol. Conserva requisits ja existents.
export function configurarRequisitsNeuroRuta(protocol: Protocol, ids: IdsNeuroRuta): void {
    for (const visita of protocol.getVisitas()) {
        const activitats = visita.getActivitatsAssociades().map(a => a.getActivitat());
        const reqs = visita.getRequisits();
        const afegir = (origenId: number, destiId: number, tipus = TipusRequisit.ACTIVITAT_COMPLETADA) => {
            const origen = activitats.find(a => a.getId() === origenId);
            const desti = activitats.find(a => a.getId() === destiId);
            if (!origen || !desti) return;
            if (!reqs.some(r => r.getActivitatOrigen().getId() === origenId && r.getActivitatDesti().getId() === destiId &&
                r.getTipus() === tipus && (r.getVisitaOrigenId() ?? visita.getId()) === visita.getId() &&
                (r.getVisitaDestiId() ?? visita.getId()) === visita.getId())) {
                reqs.push(new Requisit(origen, desti, tipus));
            }
        };
        afegir(ids.A03, ids.A02);
        afegir(ids.A02, ids.A08);
        afegir(ids.A03, ids.A08);
        afegir(ids.A08, ids.A09);
        for (const activitat of activitats) {
            if (activitat.getId() !== ids.A10) afegir(activitat.getId(), ids.A10);
            if (visita.getId() === ids.S && activitat.getId() !== ids.A01) afegir(ids.A01, activitat.getId());
        }
        if (visita.getId() === ids.S) {
            for (const origen of [ids.A03, ids.A05, ids.A06]) afegir(origen, ids.A08, TipusRequisit.RESULTAT_DISPONIBLE);
            afegir(ids.A06, ids.A07, TipusRequisit.DIES_DIFERENTS);
        }
        if (visita.getId() === ids.W8 || visita.getId() === ids.W16) {
            afegir(ids.A05, ids.A08, TipusRequisit.RESULTAT_DISPONIBLE);
        }
    }
}

// Les disponibilitats són immutables durant la cerca. Les cites són les reserves.
export function conflicteRecursos(cita: Cita, cites: Cita[]): boolean {
    const ids = new Set(cita.getRecursos().map(r => r.getId()));
    const e = cita.getEspecialista();
    const fi = sumarMinuts(cita.getDataHoraFi(), PREPARACIO);
    return cites.some(c => activa(c) && c.getDataHoraInici() < fi &&
        sumarMinuts(c.getDataHoraFi(), PREPARACIO) > cita.getDataHoraInici() &&
        (c.getRecursos().some(r => ids.has(r.getId())) ||
            (e !== null && c.getEspecialista()?.getId() === e.getId())));
}
