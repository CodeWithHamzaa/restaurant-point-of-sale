// A backup reads everything and waits for a slow USB stick, so it runs beside the counter and never in its way.
import { parentPort, workerData } from 'node:worker_threads'
import { backUp } from './backup'
import type { BackupJob } from './backup'

parentPort?.postMessage(backUp(workerData as BackupJob))
