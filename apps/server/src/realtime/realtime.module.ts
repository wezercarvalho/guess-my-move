import { readFileSync } from 'node:fs'
import { z } from 'zod'
import { RoomBudget } from './room-budget.service.js'
import { Module } from '@nestjs/common'
import { RuntimeConfigModule } from '../runtime-config.module.js'
import { ObservabilityModule } from '../observability/observability.module.js'
import { RealtimePolicy } from './realtime-policy.service.js'
import { BackendMetrics } from './backend-metrics.service.js'
import { SERVER_CONFIG, type ServerConfig } from '../server-config.js'

const deploymentState = z.object({
    activeSlot: z.enum(['blue', 'green']),
    admissionsPaused: z.boolean().optional(),
})

function roomBudget({
    deploymentSlot,
    deploymentStateFile,
}: ServerConfig): RoomBudget {
    if (!deploymentSlot || !deploymentStateFile) return new RoomBudget()

    return new RoomBudget(() => {
        try {
            const state = deploymentState.parse(
                JSON.parse(readFileSync(deploymentStateFile, 'utf8')),
            )
            return (
                state.activeSlot === deploymentSlot && !state.admissionsPaused
            )
        } catch {
            // Uma falha de leitura nunca permite criar salas fora do slot ativo.
            return false
        }
    })
}

@Module({
    imports: [RuntimeConfigModule, ObservabilityModule],
    providers: [
        RealtimePolicy,
        BackendMetrics,
        {
            provide: RoomBudget,
            inject: [SERVER_CONFIG],
            useFactory: roomBudget,
        },
    ],
    exports: [RealtimePolicy, BackendMetrics, RoomBudget],
})
export class RealtimeModule {}
