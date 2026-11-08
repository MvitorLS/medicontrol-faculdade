import { Router } from 'express';
import multer from 'multer';
import { HttpError } from '../errors';
import { authRequired } from '../middleware/auth';
import { OcrService } from '../services/OcrService';
import { PrescriptionParser } from '../services/PrescriptionParser';

export const prescriptionsRouter = Router();
prescriptionsRouter.use(authRequired);

const ocr = new OcrService();
const parser = new PrescriptionParser();

const upload = multer({
  storage: multer.memoryStorage(), // a receita nao e gravada em disco
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf';
    if (!ok) return cb(new HttpError(415, 'Envie uma imagem (JPG, PNG) ou um PDF.'));
    cb(null, true);
  },
});

// Recebe PDF/foto da receita e devolve os medicamentos encontrados para revisao
prescriptionsRouter.post('/scan', upload.single('file'), async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Envie o arquivo da receita no campo "file".');
  const text = await ocr.extractText({ buffer: req.file.buffer, mimetype: req.file.mimetype });
  res.json({ text, candidates: parser.parse(text) });
});
