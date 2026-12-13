import * as fs from 'node:fs';
import * as path from 'node:path';
import { strict as assert } from 'node:assert';
import { Greedy, IDS_NEURO_RUTA } from './Greedy';
import { activitatAplicable, validarCita, conflicteRecursos, compleixDescans } from './ValidadorRestriccions';
import { Pacient } from '../domain/Pacient';
import { Especialista } from '../domain/Especialista';
import { Recurs } from '../domain/Recurs';
import { Activitat } from '../domain/Activitat';
import { ActivitatVisita } from '../domain/ActivitatVisitat';
import { Protocol } from '../domain/Protocol';
import { Visita } from '../domain/Visita';
import { Cita } from '../domain/Cita';
import { EstatCita } from '../domain/EstatCita';
import { TipusRecurs } from '../domain/TipusRecurs';
import { TipusActivitat } from '../domain/TipusActivitats';
import { GestorDisponibilitats } from '../disponibilitat/GestorDisponibilitats';
import { FranjaHoraria } from '../disponibilitat/FranjaHoraria';
import { disponibilitatPactient as DisponibilitatPacient } from '../disponibilitat/DisponibilitatPacient';

type Fila = Record<string, string>;
const args = process.argv.slice(2);
const carpeta = path.resolve(args.find(a => !a.startsWith('--')) ?? 'data/greedy');
const estricte = args.includes('--estricte');
const e06 = args.includes('--e06');
const inici = new Date(2027, 0, 31), fiHoritzó = new Date(2028, 0, 1);
const ids = IDS_NEURO_RUTA;
const data = (d: string, h = '00:00') => new Date(`${d}T${h}:00`);
const diaISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const num = (id: string) => Number(id.replace(/^\D+/, ''));
const yes = (s: string) => s === 'YES';
function trobar<T>(x: T | undefined, id: string): T {
    if (x === undefined) throw new Error(`Identificador desconegut: ${id}`);
    return x;
}
// CSV amb BOM i camps entre cometes (incloent comes i cometes escapades).
function csv(nom: string): Fila[] {
    const text = fs.readFileSync(path.join(carpeta, nom + '.csv'), 'utf8').replace(/^\uFEFF/, '');
    const files: string[][] = []; let fila: string[] = [], camp = '', dins = false;
    for (let i=0; i<text.length; i++) {
        const c = text[i];
        if (c === '"') {
            if (dins && text[i+1] === '"') { camp += '"'; i++; }
            else dins = !dins;
        } else if (!dins && c === ',') { fila.push(camp); camp = ''; }
        else if (!dins && (c === '\n' || c === '\r')) {
            if (c === '\r' && text[i+1] === '\n') i++;
            fila.push(camp); files.push(fila); fila = []; camp = '';
        } else camp += c;
    }
    if (dins) throw new Error(`CSV amb cometes obertes: ${nom}`);
    if (fila.length || camp) { fila.push(camp); files.push(fila); }
    const cap = files.shift() ?? [];
    return files.filter(f=>f.some(Boolean)).map(f => {
        assert.equal(f.length,cap.length,`CSV mal format: ${nom}`);
        return Object.fromEntries(cap.map((k,i)=>[k,f[i]]));
    });
}
const dadesRecursos = csv('recursos'), dadesCalendari = csv('calendaris_2027');
const dadesActivitats = csv('activitats'), dadesVisites = csv('visites'), soa = csv('schedule_of_activities');
const dadesPacients = csv('participants'), disponibilitats = csv('disponibilitat_participants');
const dadesInicials = csv('cites_inicials');
const gestor = new GestorDisponibilitats(new Date(2027,0,1), fiHoritzó);
const tipusProfessional: Partial<Record<TipusRecurs, TipusActivitat>> = {
    [TipusRecurs.NEU]: TipusActivitat.NEUROLOGIA,
    [TipusRecurs.ENF]: TipusActivitat.INFERMERIA,
    [TipusRecurs.NPS]: TipusActivitat.NEUROPSICOLOGIA
};
const recursos = dadesRecursos.map(r=>new Recurs(r.resource_id,r.nom,r.group_id as TipusRecurs,r.edifici,false));
const recurs = (id: string) => trobar(recursos.find(r=>r.getId()===id),id);
const especialistes = recursos.filter(r=>tipusProfessional[r.getTipus()]!==undefined).map((r,i)=>
    new Especialista(101+i,r.getName(),`e${i}@demo.invalid`,tipusProfessional[r.getTipus()]!,[r]));
const activitats = dadesActivitats.map(a=> {
    const grups = a.grups_simultanis.split(';') as TipusRecurs[];
    return new Activitat(num(a.activity_id),a.nom,a.nota,+a.durada_min,a.activity_id==='A04'?15:0,
        tipusProfessional[grups[0]]??TipusActivitat.IMATGE,grups,a.activity_id==='A03'?2:['A05','A06'].includes(a.activity_id)?1:0);
});
const activitat = (id: string) => trobar(activitats.find(a=>a.getId()===num(id)),id);
const protocol = new Protocol(1,'NEURO-RUTA 02',168);
const visites = dadesVisites.map((v,i)=>new Visita(i+1,protocol,v.nom,'',soa.filter(a=>a[v.visit_id]==='X'||a[v.visit_id]==='O')
    .map(a=>new ActivitatVisita(activitat(a.activity_id),a[v.visit_id]==='X')),[],+v.dia_min,+v.dia_max));
visites.forEach(v=>protocol.afegirVisita(v));
const visita = (id: string) => trobar(visites[dadesVisites.findIndex(v=>v.visit_id===id)],id);
const pacients = dadesPacients.map(p=>new Pacient(num(p.participant_id),p.participant_id,`${p.participant_id}@demo.invalid`,protocol,yes(p.accepta_tau),yes(p.elegible_tau),[]));
const pacient = (id: string) => trobar(pacients.find(p=>p.getId()===num(id)),id);
const disp = dadesPacients.map(p=>new DisponibilitatPacient(num(p.participant_id),data(p.d0_min),data(p.d0_max),data(p.d0_preferit),+p.max_min_actius_dia,yes(p.acompanyant_nps)));
// E06 bloqueja tot el grup PET entre l'1 de febrer i el 31 de març inclusius.
const free = dadesCalendari.filter(r=>r.status==='FREE' && !(e06 && r.group_id==='PET' && r.data>='2027-02-01' && r.data<='2027-03-31'));
for (const r of free) gestor.afegirFranja('REC:'+r.resource_id,new FranjaHoraria(data(r.data,r.inici),data(r.data,r.fi)));
// El CSV de participants conté disponibilitat positiva setmanal. En carreguem
// el complement com a INDISPONIBILITAT, sobre tot l'horitzó del gestor.
for (const p of pacients) {
    let cursor = new Date(2027,0,1);
    for (let d=new Date(inici); d<fiHoritzó; d.setDate(d.getDate()+1)) {
        const franges = disponibilitats.filter(r=>num(r.participant_id)===p.getId() && +r.dia_setmana_iso===(d.getDay()||7)).sort((a,b)=>a.inici.localeCompare(b.inici));
        for (const r of franges) {
            const a=data(diaISO(d),r.inici), b=data(diaISO(d),r.fi);
            if (cursor<a) gestor.afegirIndisponibilitat(p,cursor,a);
            if (b>cursor) cursor=b;
        }
    }
    if (cursor<fiHoritzó) gestor.afegirIndisponibilitat(p,cursor,fiHoritzó);
}
const inicials = dadesInicials.map(c=> {
    const rs=c.resource_ids.split(';').map(recurs);
    const esp=especialistes.find(e=>e.getRecurs().some(r=>rs.some(x=>x.getId()===r.getId())))??null;
    const cita=new Cita(num(c.appointment_id),pacient(c.participant_id),esp,activitat(c.activity_id),visita(c.visit_id),rs,data(c.data,c.inici),EstatCita.CONFIRMADA);
    assert.equal(+cita.getDataHoraFi(),+data(c.data,c.fi),`Durada inicial incorrecta: ${c.appointment_id}`);
    return cita;
});
console.log(`Mode: ${e06?'E06 (PET bloquejat)':'base'} | ${estricte?'menor disponibilitat':'confirmades primer + menor disponibilitat'}`);
console.log(`Carregats: ${pacients.length} pacients, ${especialistes.length} especialistes, ${recursos.length} recursos, ${inicials.length} cites inicials.`);
const motor = new Greedy(pacients,especialistes,recursos,gestor,disp,inicials);
console.time('Temps Greedy');
const resultat = motor.planificar(ids,inici,!estricte);
console.timeEnd('Temps Greedy');
const clau=(p: Pacient,v:Visita,a:Activitat)=>`${p.getId()}:${v.getId()}:${a.getId()}`;
const esperades = new Set(pacients.flatMap(p=>visites.flatMap(v=>v.getActivitatsAssociades().filter(a=>activitatAplicable(p,v,a.getActivitat(),ids)).map(a=>clau(p,v,a.getActivitat())))));
const assignades = resultat.cites.map(c=>clau(c.getPacient(),c.getVisita(),c.getActivitat()));
const pendents = resultat.noAssignades.map(n=>clau(n.tasca.getPacient(),n.tasca.getVisita(),n.tasca.getActivitat()));
assert.equal(new Set([...assignades,...pendents]).size,assignades.length+pendents.length,'Activitat duplicada');
assert.deepEqual(new Set([...assignades,...pendents]),esperades,'Activitats perdudes o no aplicables');
assert.equal(new Set(resultat.cites.map(c=>c.getId())).size,resultat.cites.length,'ID de cita duplicat');
for(const c of inicials) assert.ok(resultat.cites.includes(c),'Cita inicial perduda');
let validades=0, parcials=0;
for (const c of resultat.cites) {
    const altres=resultat.cites.filter(x=>x!==c), p=c.getPacient();
    assert.equal(conflicteRecursos(c,altres),false,`Solapament de recursos: ${c.getId()}`);
    assert.equal(compleixDescans(c,altres),true,`Solapament/descans: ${c.getId()}`);
    const a=+c.getDataHoraInici(), b=+c.getDataHoraFi()+10*60000;
    for(const r of c.getRecursos()) {
        const files=inicials.includes(c)?dadesCalendari.filter(f=>f.resource_id===r.getId() && f.status==='RESERVED' && num(f.reference)===c.getId()):free.filter(f=>f.resource_id===r.getId());
        // Cobertura de l'interval per la unió de files vàlides del CSV.
        let cobert=a;
        for(const f of files.map(f=>[+data(f.data,f.inici),+data(f.data,f.fi)]).sort((x,y)=>x[0]-y[0])) {
            if(f[0]<=cobert && f[1]>cobert)cobert=f[1];
            if(cobert>=b)break;
        }
        assert.ok(cobert>=b,`Recurs ${r.getId()} sense cobertura CSV: cita ${c.getId()}`);
    }
    if(inicials.includes(c)) continue;
    const d0=resultat.d0Planificats.get(p.getId());
    if(!d0){parcials++;continue;}
    const v=validarCita(c,{gestor,cites:altres,disponibilitat:trobar(disp.find(d=>d.getIdPacient()===p.getId()),p.getName()),d0,ids,iniciPlanificacio:inici});
    assert.ok(v.valid,`Cita ${c.getId()}: ${v.motiu}`); validades++;
}
console.table(pacients.map(p=>({pacient:p.getName(),assignades:resultat.cites.filter(c=>c.getPacient()===p).length,pendents:resultat.noAssignades.filter(n=>n.tasca.getPacient()===p).length,D0:resultat.d0Planificats.has(p.getId())?diaISO(resultat.d0Planificats.get(p.getId())!):'—'})));
console.log(`TOTAL: ${resultat.cites.length}/${esperades.size} assignades; ${pendents.length} pendents; ${resultat.conflictes.length} conflictes.`);
console.log(`Comprovacions OK: cobertura CSV, cites inicials, duplicats i solapaments. ${validades} cites noves revalidades; ${parcials} cites parcials sense D0 (no revalidades íntegrament).`);
for (const c of resultat.conflictes) console.warn('CONFLICTE:',c);
if (e06) {
    assert.ok(pendents.length>0,'E06 ha de deixar activitats pendents');
    assert.ok(!resultat.cites.some(c=>c.getActivitat().getId()===ids.A06),'E06 no ha de programar PET amiloide amb aquest dataset');
    console.log('E06 OK: el motor no força PET amiloide ni un calendari complet.');
}
const output = {
    mode:e06?'E06':'base', assignades:assignades.length, total:esperades.size,
    cites:resultat.cites.map(c=>({id:c.getId(),pacient:c.getPacient().getName(),especialista:c.getEspecialista()?.getName()??null,visita:c.getVisita().getName(),activitat:c.getActivitat().getName(),inici:c.getDataHoraInici().toISOString(),fi:c.getDataHoraFi().toISOString(),recursos:c.getRecursos().map(r=>r.getId()),estat:EstatCita[c.getEstat()]})),
    noAssignades:resultat.noAssignades.map(n=>({pacient:n.tasca.getPacient().getName(),visita:n.tasca.getVisita().getName(),activitat:n.tasca.getActivitat().getName(),motiu:n.motiu})),
    d0Planificats:Object.fromEntries([...resultat.d0Planificats].map(([id,d])=>[id,diaISO(d)])), conflictes:resultat.conflictes
};
const sortida=path.resolve(e06?'resultat-greedy-e06.json':estricte?'resultat-greedy-estricte.json':'resultat-greedy.json');
fs.writeFileSync(sortida,JSON.stringify(output,null,2));
console.log('Calendari i pendents:',sortida);

// Agenda detallada per pacient (hores locals de Barcelona).
const horaAgenda = (d: Date) => d.toLocaleTimeString('ca-ES', {
    timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit'
});
const dataAgenda = (d: Date) => d.toLocaleDateString('ca-ES', {
    timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', year: 'numeric'
});
for (const p of pacients) {
    const citesPacient = resultat.cites
        .filter(c => c.getPacient().getId() === p.getId())
        .sort((a,b) => +a.getDataHoraInici() - +b.getDataHoraInici());
    const pendentsPacient = output.noAssignades.filter(n => n.pacient === p.getName());
    console.log(`\n=== ${p.getName()} | ${citesPacient.length} cites | ${pendentsPacient.length} pendents ===`);
    console.table(citesPacient.map(c => ({
        Data: dataAgenda(c.getDataHoraInici()),
        Inici: horaAgenda(c.getDataHoraInici()),
        Fi: horaAgenda(c.getDataHoraFi()),
        Visita: c.getVisita().getName(),
        Activitat: c.getActivitat().getName(),
        Especialista: c.getEspecialista()?.getName() ?? 'Equip i personal d’imatge',
        Recursos: c.getRecursos().map(r => r.getId()).join(', '),
        Estat: EstatCita[c.getEstat()]
    })));
    if (pendentsPacient.length) console.table(pendentsPacient);
}
