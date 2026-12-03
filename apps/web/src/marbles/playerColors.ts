import { type Competitor } from '@guess-my-move/marbles'

const PLAYER_COLORS = {
    own: '#3b82f6',
    rival: '#ef4444',
}

export function marblePlayerColor(
    owner: Competitor,
    ownRole: Competitor,
): string {
    return owner === ownRole ? PLAYER_COLORS.own : PLAYER_COLORS.rival
}
