// game/workers/wordBankWorker.js
import { workerData, parentPort } from 'worker_threads';
import { generateWordBanksDirectly } from '../services/wordBankEngine.js';

if (workerData) {
    try {
        const result = generateWordBanksDirectly(workerData);
        parentPort.postMessage(result);
    } catch (error) {
        parentPort.postMessage({ error: error.message, stack: error.stack });
    }
} else if (parentPort) {
    parentPort.on('message', (msg) => {
        const { requestId, payload } = msg || {};
        try {
            const result = generateWordBanksDirectly(payload || {});
            parentPort.postMessage({ requestId, result });
        } catch (error) {
            parentPort.postMessage({ requestId, error: error.message, stack: error.stack });
        }
    });
}
