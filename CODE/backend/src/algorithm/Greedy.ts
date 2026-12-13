import { Pacient } from "../domain/Pacient";
import { Especialista } from "../domain/Especialista";
import { Recurs } from "../domain/Recurs";
import { Cita } from "../domain/Cita";
import { EstatCita } from "../domain/EstatCita";
import { TipusRecurs } from "../domain/TipusRecurs";
import { TipusRequisit } from "../domain/TipusRequisit";
import { FranjaHoraria } from "../disponibilitat/FranjaHoraria";
import { GestorDisponibilitats } from "../disponibilitat/GestorDisponibilitats";
import { disponibilitatPactient as DisponibilitatPacient } from "../disponibilitat/DisponibilitatPacient";
import { TascaPendent, ResultatPlanificacio } from "./TipusPlanificacio";
import { IdsNeuroRuta, ContextValidacio, configurarRequisitsNeuroRuta, activitatAplicable, buscarCita, validarCita, dinsFinestra, compleixRequisits, visitaAnteriorTancada, compleixLimitDiari, compleixDescans, conflicteRecursos, pacientDisponible, dataResultatDisponible, recursosCompatibles } from "./ValidadorRestriccions";

const M = 60000;
const PROFESSIONALS = new Set([TipusRecurs.NEU, TipusRecurs.ENF, TipusRecurs.NPS]);
export const IDS_NEURO_RUTA: IdsNeuroRuta = { A01:1,A02:2,A03:3,A04:4,A05:5,A06:6,A07:7,A08:8,A09:9,A10:10,S:1,B:2,W8:4,W16:6 };
function dia(d: Date): Date { const r = new Date(d.getTime()); r.setHours(0,0,0,0); return r; }
function dies(d: Date, n: number): Date { const r=dia(d); r.setDate(r.getDate()+n); return r; }
function activa(c: Cita): boolean { return c.getEstat() !== EstatCita.CANCELADA; }
function clau(t: TascaPendent): string { return `${t.getPacient().getId()}:${t.getVisita().getId()}:${t.getActivitat().getId()}`; }
type Opcio = { recursos: Recurs[]; especialista: Especialista | null };
type Prova = { cites: Cita[]; noAssignades: ResultatPlanificacio['noAssignades']; errors: string[]; d0: Date; score: number[] };

export class Greedy {
    private cites: Cita[];
    private pendents: TascaPendent[];
    private readonly inicials: Cita[];
    constructor(private pacients: Pacient[], private especialistes: Especialista[], private recursos: Recurs[],
        private gestor: GestorDisponibilitats, private disponibilitatsPacients: DisponibilitatPacient[],
        cites: Cita[] = [], pendents: TascaPendent[] = []) {
        this.inicials = [...cites]; this.cites = [...cites]; this.pendents = [...pendents];
    }
    getPacients() { return this.pacients; }
    getEspecialistes() { return this.especialistes; }
    getRecursos() { return this.recursos; }
    getGestor() { return this.gestor; }
    getDisponibilitatsPacients() { return this.disponibilitatsPacients; }
    getCites() { return this.cites; }
    getPendents() { return this.pendents; }

    public planificar(
    ids: IdsNeuroRuta = IDS_NEURO_RUTA,
    iniciPlanificacio = new Date(2027, 0, 31),
    permetrePrioritzarConfirmades = true
): ResultatPlanificacio {

    for (const p of this.pacients) {
        this.gestor.assegurarDisponibilitatCompleta(p);
    }

    for (const e of this.especialistes) {
        this.gestor.assegurarDisponibilitatCompleta(e);
    }

    const primera = this.planificarIntern(
        ids,
        iniciPlanificacio,
        permetrePrioritzarConfirmades
    );

    let resultat = primera;

    if (
        permetrePrioritzarConfirmades &&
        (primera.noAssignades.length ||
         primera.conflictes.length)
    ) {
        const segona = this.planificarIntern(
            ids,
            iniciPlanificacio,
            false
        );

        const score = (r: ResultatPlanificacio) => [
            r.conflictes.filter(x =>
                x.includes("Cita inicial")
            ).length,

            r.noAssignades.filter(x =>
                x.tasca.getObligatoria()
            ).length,

            r.noAssignades.length,
            r.conflictes.length
        ];

        if (this.millor(score(segona), score(primera))) {
            resultat = segona;
        }
    }

    this.cites = [...resultat.cites];
    this.pendents = resultat.noAssignades.map(x => x.tasca);

    return resultat;
}
    private planificarIntern(ids: IdsNeuroRuta, iniciPlanificacio: Date, confirmadesPrimer: boolean): ResultatPlanificacio {
        // Cada execució parteix de les mateixes cites i disponibilitats originals.
        this.cites = this.inicials.filter(activa);
        this.pendents = [];
        const resultat: ResultatPlanificacio = { cites: [], noAssignades: [], d0Planificats: new Map(), conflictes: [] };
        for (const protocol of new Set(this.pacients.map(p => p.getProtocol()))) configurarRequisitsNeuroRuta(protocol, ids);
        const minuts = (p: Pacient) => {
            const disp = this.disponibilitatsPacients.find(d => d.getIdPacient() === p.getId());
            if (!disp || !(disp.getD0Min() <= disp.getD0Max())) return 0;
            const finestres: FranjaHoraria[] = [];
            for (const v of p.getProtocol().getVisitas()) {
                const inici = new Date(Math.max(+dies(disp.getD0Min(), v.getDiaMin()), +iniciPlanificacio));
                const fi = dies(disp.getD0Max(), v.getDiaMax() + 1);
                if (inici < fi) finestres.push(new FranjaHoraria(inici, fi));
            }
            return this.gestor.minutsDisponiblesPacient(p.getId(), finestres);
        };
        const disponibilitat = new Map(this.pacients.map(p => [p.getId(), minuts(p)]));
        const fixades = (p:Pacient) => this.inicials.filter(c=>(c.getEstat()===EstatCita.CONFIRMADA || c.getEstat()===EstatCita.COMPLETADA) && c.getPacient().getId()===p.getId()).length;
        const ordenats = this.pacients.filter(p => p.getActive()).sort((a,b) =>
            (confirmadesPrimer ? fixades(b)-fixades(a) : 0) || disponibilitat.get(a.getId())!-disponibilitat.get(b.getId())! || a.getId()-b.getId());
        let properId = Math.max(0,...this.inicials.map(c=>c.getId()))+1;
        for (const pacient of ordenats) {
            const disp = this.disponibilitatsPacients.find(d=>d.getIdPacient()===pacient.getId());
            if (!disp) { resultat.conflictes.push(`Pacient ${pacient.getId()}: falta disponibilitat/D0`); continue; }
            const candidats: Date[] = [];
            const min=dia(disp.getD0Min()), max=dia(disp.getD0Max());
            if (Number.isFinite(min.getTime()) && Number.isFinite(max.getTime())) {
                for (let d=min; d<=max; d=dies(d,1)) candidats.push(d);
            }
            candidats.sort((a,b)=>Math.abs(+a-+dia(disp.getD0Preferit()))-Math.abs(+b-+dia(disp.getD0Preferit())) || +a-+b);
            let millor: Prova | undefined;
            for (const d0 of candidats) {
                const prova = this.provar(pacient,disp,d0,ids,iniciPlanificacio,properId);
                if (!millor || this.millor(prova.score,millor.score)) millor=prova;
            }
            if (!millor) { resultat.conflictes.push(`Pacient ${pacient.getId()}: rang D0 invàlid`); continue; }
            if (millor.errors.length) {
                // No publiquem cites noves d'una prova que invalida una cita preexistent.
                resultat.conflictes.push(...millor.errors.map(e=>`Pacient ${pacient.getId()}: ${e}`));
                const tasques=this.generarTasques(pacient,millor.d0,ids,this.cites);
                resultat.noAssignades.push(...tasques.map(tasca=>({tasca,motiu:'Cites inicials incompatibles; cal revisió humana'})));
                continue;
            }
            this.cites.push(...millor.cites);
            properId += millor.cites.length;
            resultat.noAssignades.push(...millor.noAssignades);
            if (buscarCita(this.cites,pacient.getId(),ids.B,ids.A09)) resultat.d0Planificats.set(pacient.getId(),millor.d0);
            else resultat.conflictes.push(`Pacient ${pacient.getId()}: D0 no confirmable (A09 basal no assignada); agenda parcial referida al D0 candidat ${millor.d0.toLocaleDateString('ca-ES')}`);
        }
        this.pendents = resultat.noAssignades.map(n=>n.tasca);
        resultat.cites = [...this.cites].sort((a,b)=>+a.getDataHoraInici()-+b.getDataHoraInici());
        return resultat;
    }
    private millor(a:number[],b:number[]):boolean { for(let i=0;i<a.length;i++){ if(a[i]!==b[i]) return a[i]<b[i]; } return false; }
    private generarTasques(p: Pacient,d0:Date,ids:IdsNeuroRuta,cites:Cita[]):TascaPendent[] {
        return p.getProtocol().getVisitas().flatMap(v=>v.getActivitatsAssociades().filter(a=>
            activitatAplicable(p,v,a.getActivitat(),ids) && !buscarCita(cites,p.getId(),v.getId(),a.getActivitat().getId())
        ).map(a=>new TascaPendent(p,v,a.getActivitat(),a.isObligatori(),dies(d0,v.getDiaMin()),dies(d0,v.getDiaMax()+1))));
    }
    private provar(p:Pacient,disp:DisponibilitatPacient,d0:Date,ids:IdsNeuroRuta,inici:Date,id:number):Prova {
        const base=[...this.cites], noves:Cita[]=[];
        const ctx:ContextValidacio={gestor:this.gestor,cites:base,disponibilitat:disp,d0,ids,iniciPlanificacio:inici};
        const tasques=this.generarTasques(p,d0,ids,base);
        const motius=new Map<string,string>();
        // Prioritzem proves amb informe i equipament escàs, sense saltar dependències.
        const ordre=[ids.A01,ids.A03,ids.A06,ids.A05,ids.A07,ids.A02,ids.A04,ids.A08,ids.A09,ids.A10];
        const visites=p.getProtocol().getVisitas();
        const pendents=[...tasques].sort((a,b)=>visites.indexOf(a.getVisita())-visites.indexOf(b.getVisita()) || ordre.indexOf(a.getActivitat().getId())-ordre.indexOf(b.getActivitat().getId()));
        let progres=true;
        while(progres && pendents.length){
            progres=false;
            for(let i=0;i<pendents.length;){
                const t=pendents[i];
                const r=this.buscarFranja(t,ctx,id+noves.length);
                if(r.cita){base.push(r.cita);noves.push(r.cita);pendents.splice(i,1);progres=true;}
                else {motius.set(clau(t),r.motiu);i++;}
            }
        }
        const noAssignades=pendents.map(tasca=>({tasca,motiu:motius.get(clau(tasca))??'No s’ha trobat franja compatible'}));
        // Cites inicials ocupen RESERVED al CSV, no FREE. Auditem la resta de restriccions.
        const errors:string[]=[];
        for(const c of this.cites.filter(c=>c.getPacient().getId()===p.getId())) {
            const altres=base.filter(a=>a!==c);
            if(!dinsFinestra(c,ctx) || !activitatAplicable(p,c.getVisita(),c.getActivitat(),ids) ||
               !compleixRequisits(c,altres,ids).valid || !visitaAnteriorTancada(c,altres,ids) ||
               !compleixLimitDiari(c,altres,disp.getMaxMinActiusDia()) || !compleixDescans(c,altres) ||
               !pacientDisponible(c,this.gestor) || conflicteRecursos(c,altres) ||
                (c.getEstat() !== EstatCita.COMPLETADA && !recursosCompatibles(c,this.gestor,false).valid)) errors.push(`Cita inicial ${c.getId()} incompatible amb el pla`);
        }
        const oblig=noAssignades.filter(n=>n.tasca.getObligatoria()).length;
        const diesPresencials=new Set(base.filter(c=>c.getPacient().getId()===p.getId()).map(c=>+dia(c.getDataHoraInici()))).size;
        return {cites:noves,noAssignades,errors,d0,score:[errors.length?1:0,oblig,noAssignades.length,diesPresencials,Math.abs(+d0-+dia(disp.getD0Preferit()))]};
    }
    private opcions(t:TascaPendent):Opcio[]{
        const grups=t.getActivitat().getRecursosNecessaris();
        let combinacions:Recurs[][]=[[]];
        for(const grup of grups){
            const alternatives=this.recursos.filter(r=>r.getTipus()===grup);
            combinacions=combinacions.flatMap(c=>alternatives.filter(r=>!c.some(x=>x.getId()===r.getId())).map(r=>[...c,r]));
        }
        const resultat:Opcio[]=[];
        for(const recursos of combinacions){
            const prof=recursos.find(r=>PROFESSIONALS.has(r.getTipus()));
            if(!prof){resultat.push({recursos,especialista:null});continue;}
            for(const especialista of this.especialistes){
                if(especialista.getActive() && especialista.getEspecialistaDe()===t.getActivitat().getTipus() && especialista.getRecurs().some(r=>r.getId()===prof.getId())) resultat.push({recursos,especialista});
            }
        }
        return resultat;
    }
    private buscarFranja(t:TascaPendent,ctx:ContextValidacio,id:number):{cita?:Cita;motiu:string}{
        const p=t.getPacient(),v=t.getVisita(),a=t.getActivitat(),ids=ctx.ids;
        const visites=p.getProtocol().getVisitas(), index=visites.indexOf(v);
        let min=Math.max(+t.getDataMin(),+ctx.iniciPlanificacio), max=+t.getDataMax();
        if(v.getId()===ids.B && a.getId()===ids.A09){min=Math.max(min,+dia(ctx.d0));max=Math.min(max,+dies(ctx.d0,1));}
        // Evita buscar milers de franges per a tasques encara bloquejades.
        for(let i=0;i<index;i++){
            const c=buscarCita(ctx.cites,p.getId(),visites[i].getId(),ids.A10);
            if(!c) return {motiu:`Visita anterior pendent: ${visites[i].getName()}`};
            min=Math.max(min,+c.getDataHoraFi());
        }
        for(const propietaria of visites) for(const req of propietaria.getRequisits()){
            const vo=req.getVisitaOrigenId()??propietaria.getId(), vd=req.getVisitaDestiId()??propietaria.getId();
            if(vd!==v.getId() || req.getActivitatDesti().getId()!==a.getId() || req.getTipus()===TipusRequisit.DIES_DIFERENTS) continue;
            const origen=visites.find(x=>x.getId()===vo);
            if(req.getActivitatOrigen().getId()===ids.A07 && origen && !activitatAplicable(p,origen,req.getActivitatOrigen(),ids))continue;
            const c=buscarCita(ctx.cites,p.getId(),vo,req.getActivitatOrigen().getId());
            if(!c)return {motiu:`Falta programar ${req.getActivitatOrigen().getName()}`};
            min=Math.max(min,+(req.getTipus()===TipusRequisit.RESULTAT_DISPONIBLE?dataResultatDisponible(c):c.getDataHoraFi()));
        }
        const opcions=this.opcions(t);
        if(!opcions.length)return {motiu:'No hi ha recursos o especialista compatible (reviseu assignació professional)'};
        const durada=a.getDurada()*M;
        if(!Number.isFinite(durada)||durada<=0)return {motiu:'Durada incorrecta'};
        let motiu='Cap franja simultània disponible dins la finestra';
        // El gestor guarda només FREE. No modifiquem els mapes: les cites són els bloquejos.
        for(const f of this.gestor.obtenirFrangesPacient(p.getId())){
            const fi=Math.min(max,+f.getFi());
            for(let ms=Math.ceil(Math.max(min,+f.getInici())/(5*M))*5*M;ms+durada<=fi;ms+=5*M){
                const inici=new Date(ms),fiRec=new Date(ms+durada+10*M);
                for(const op of opcions){
                    if(!op.recursos.every(r=>this.gestor.estaDisponible('REC:'+r.getId(),inici,fiRec)))continue;
                    const cita=new Cita(id,p,op.especialista,a,v,op.recursos,inici,EstatCita.PENDENTDECONFIRMAR);
                    const val=validarCita(cita,ctx);
                    if(val.valid)return {cita,motiu:''};
                    motiu=val.motiu??motiu;
                }
            }
        }
        return {motiu};
    }
}
