import { createWorker, Worker } from 'tesseract.js';
import pdfParse from 'pdf-parse';
import { HttpError } from '../errors';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const por = require('@tesseract.js-data/por') as { langPath: string; gzip: boolean };

const IDLE_MS = 5 * 60 * 1000;

/**
 * Leitura de texto de receitas:
 *  - PDF com texto: extrai direto (pdf-parse)
 *  - Foto/imagem: OCR local em portugues (Tesseract). O "worker" fica carregado
 *    por alguns minutos e depois e encerrado para liberar memoria do servidor.
 */
export class OcrService {
  private worker: Worker | null = null;
  private idleTimer: NodeJS.Timeout | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  async extractText(file: { buffer: Buffer; mimetype: string }): Promise<string> {
    if (file.mimetype === 'application/pdf') {
      const parsed = await pdfParse(file.buffer);
      const text = parsed.text?.trim() ?? '';
      if (text.length < 20) {
        throw new HttpError(
          422,
          'Esse PDF parece ser uma imagem digitalizada. Envie uma foto ou print da receita.',
        );
      }
      return text;
    }
    return this.recognize(file.buffer);
  }

  private recognize(image: Buffer): Promise<string> {
    // serializa as leituras: um worker so processa uma imagem por vez
    const run = this.queue.then(async () => {
      this.clearIdle();
      const worker = await this.getWorker();
      const { data } = await worker.recognize(image);
      this.scheduleIdle();
      return data.text;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async getWorker(): Promise<Worker> {
    if (!this.worker) {
      this.worker = await createWorker('por', 1, {
        langPath: por.langPath,
        gzip: por.gzip,
        cacheMethod: 'none',
      });
    }
    return this.worker;
  }

  private clearIdle() {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = null;
  }

  private scheduleIdle() {
    this.idleTimer = setTimeout(async () => {
      const worker = this.worker;
      this.worker = null;
      await worker?.terminate();
    }, IDLE_MS);
    this.idleTimer.unref();
  }
}
