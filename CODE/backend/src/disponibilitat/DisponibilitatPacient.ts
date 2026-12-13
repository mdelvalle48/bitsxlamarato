export class disponibilitatPactient {
    
    private idPacient: number;
    private d0Min: Date;
    private d0Max: Date;
    private d0Preferit: Date;
    private maxMinActiusDia: number;
    private acompanyantNPS: boolean;

    constructor(idPacient: number, d0Min: Date, d0Max: Date, d0Preferit: Date, maxMinActiusDia: number, acompanyantNPS: boolean){
        this.idPacient = idPacient;
        this.d0Min = d0Min;
        this.d0Max = d0Max;
        this.d0Preferit = d0Preferit;
        this.maxMinActiusDia = maxMinActiusDia;
        this.acompanyantNPS = acompanyantNPS;
    }

    public getIdPacient(): number {
        return this.idPacient;
    }

    public getD0Min(): Date {
        return this.d0Min;
    }

    public getD0Max(): Date {
        return this.d0Max;
    }

    public getD0Preferit(): Date {
        return this.d0Preferit;
    }

    public getMaxMinActiusDia(): number {
        return this.maxMinActiusDia;
    }

    public getAcompanyantNPS(): boolean {
        return this.acompanyantNPS;
    }
}