/** Fontes explícitas dos domínios, consultadas sincronicamente antes de criar salas. */
export class RoomBudget {
    private readonly sources = new Map<'marbles' | 'swing', () => number>()
    constructor(private readonly acceptsCreation: () => boolean = () => true) {}

    register(game: 'marbles' | 'swing', read: () => number): void {
        this.sources.set(game, read)
    }
    get activeRooms(): number {
        return [...this.sources.values()].reduce((sum, read) => sum + read(), 0)
    }
    canAdmitCreation(): boolean {
        return this.acceptsCreation()
    }
    canCreate(maxRooms: number): boolean {
        return this.activeRooms < maxRooms && this.canAdmitCreation()
    }
}
