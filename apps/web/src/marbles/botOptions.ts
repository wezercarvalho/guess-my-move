import { type BotLevel } from '@guess-my-move/marbles'

export const BOT_LEVEL_LABEL: Record<BotLevel, string> = {
    easy: 'Fácil',
    medium: 'Médio',
    hard: 'Difícil',
}

export const BOT_LEVEL_OPTIONS = Object.entries(BOT_LEVEL_LABEL).map(
    ([value, label]) => ({
        value: value as BotLevel,
        label,
    }),
)
