import { Injectable } from '@nestjs/common'
import { CaseSimulation } from '@medtrack/shared'

@Injectable()
export class SimulationStore {
  private cases = new Map<string, CaseSimulation>()

  save(id: string, cas: CaseSimulation) { this.cases.set(id, cas) }
  get(id: string) { return this.cases.get(id) ?? null }
  clear(id: string) { this.cases.delete(id) }
}
