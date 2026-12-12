export abstract class Unusari {

    protected readonly id: number;
    protected name: string;
    protected email: string;
    protected active: boolean;

    constructor(id: number, name: string, email: string) {
        this.id = id;
        this.name = name;
        this.email = email;
        this.active = true;
    }

    public getId(): number {
        return this.id;
    }

    public getName(): string {
        return this.name;
    }
}