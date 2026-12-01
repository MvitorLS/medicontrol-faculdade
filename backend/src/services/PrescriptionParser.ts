import { MedicationType } from '../models';

export interface PrescriptionCandidate {
  name: string;
  dosage: string;
  type: MedicationType;
  timesPerDay: number;
  times: string[];
  durationDays: number | null;
  instruction: string | null; // trecho da receita usado pra tirar a frequencia
  rawLine: string;
}

const DOSE_RE = /(\d+(?:[.,]\d+)?)\s*(mg|mcg|µg|ug|g|ml|ui|%)(?![a-zà-ÿ])/i;
const IGNORE_LINE_RE = /\b(crm|cpf|rg|crf|cnpj|telefone|fone|cep)\b/i;

const DEFAULT_TIMES: Record<number, string[]> = {
  1: ['08:00'],
  2: ['08:00', '20:00'],
  3: ['08:00', '14:00', '20:00'],
  4: ['06:00', '12:00', '18:00', '22:00'],
  5: ['06:00', '10:00', '14:00', '18:00', '22:00'],
  6: ['04:00', '08:00', '12:00', '16:00', '20:00', '00:00'],
};

const WORD_NUMBERS: Record<string, number> = {
  uma: 1,
  um: 1,
  duas: 2,
  dois: 2,
  tres: 3,
  três: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
};

function strip(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/**
 * Le o texto bruto de uma receita (vindo de OCR ou PDF) e tenta identificar
 * medicamentos, dosagem, frequencia de uso e duracao do tratamento.
 * E uma heuristica: o usuario sempre revisa o resultado antes de salvar.
 */
export class PrescriptionParser {
  parse(text: string): PrescriptionCandidate[] {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.replace(/\s+/g, ' ').trim())
      .filter(Boolean);

    const results: PrescriptionCandidate[] = [];
    const seen = new Set<string>();

    lines.forEach((line, index) => {
      const dose = DOSE_RE.exec(line);
      if (!dose || IGNORE_LINE_RE.test(line)) return;

      const name = this.extractName(line.slice(0, dose.index), lines[index - 1]);
      if (!name) return;

      const dosage = this.normalizeDosage(dose[1], dose[2]);
      const key = `${name.toLowerCase()}|${dosage.toLowerCase()}`;
      if (seen.has(key)) return;
      seen.add(key);

      // contexto: a propria linha + as proximas ate aparecer outra linha com dose
      const context = [line];
      for (let i = index + 1; i < Math.min(lines.length, index + 3); i += 1) {
        if (DOSE_RE.test(lines[i])) break;
        context.push(lines[i]);
      }
      const ctx = context.join(' ');

      const timesPerDay = this.detectTimesPerDay(ctx);
      results.push({
        name,
        dosage,
        type: this.detectType(ctx),
        timesPerDay: timesPerDay ?? 1,
        times: DEFAULT_TIMES[timesPerDay ?? 1],
        durationDays: this.detectDuration(ctx),
        instruction: timesPerDay ? ctx : null,
        rawLine: line,
      });
    });

    return results;
  }

  private extractName(before: string, previousLine?: string): string | null {
    let name = before
      .replace(/^\s*\d+\s*[.)\-–]\s*/, '') // numeracao "1." "2)"
      .replace(/^(uso\s+(oral|interno|externo|topico|tópico)\s*[:\-–]?\s*)/i, '')
      .replace(/^(tomar|usar|aplicar|ingerir)\s+/i, '')
      .replace(
        /^\d+\s*(comprimidos?|capsulas?|cápsulas?|cp|caps?|gotas?|ml)\s+(de\s+)?/i,
        '',
      )
      .replace(/[-–:,;(]+\s*$/, '')
      .trim();

    // linhas tipo "1 comprimido de Losartana": pega o que vem depois do ultimo " de "
    if (/\sde\s/i.test(name) && name.split(/\sde\s/i).length === 2 && name.length > 25) {
      name = name.split(/\sde\s/i)[1];
    }

    // dose no comeco da linha: o nome pode estar na linha anterior
    if (name.length < 3 && previousLine && !DOSE_RE.test(previousLine)) {
      name = previousLine.replace(/^\s*\d+\s*[.)\-–]\s*/, '').trim();
    }

    name = name.replace(/\s+/g, ' ');
    const words = name.split(' ');
    if (words.length > 4) name = words.slice(-3).join(' ');
    if (name.length < 3 || name.length > 60 || !/[a-zà-ÿ]{3}/i.test(name)) return null;
    return name.charAt(0).toUpperCase() + name.slice(1);
  }

  private normalizeDosage(value: string, unit: string): string {
    const u = unit.toLowerCase();
    return `${value}${u === 'ui' ? 'UI' : u === 'ug' || u === 'µg' ? 'mcg' : u}`;
  }

  private detectType(ctx: string): MedicationType {
    const t = strip(ctx.toLowerCase());
    if (/\b(comprimido|comp\.?|cp|dragea)s?\b/.test(t)) return 'comprimido';
    if (/\b(capsula|caps?)s?\b/.test(t)) return 'capsula';
    if (/\b(gota|gotas|gt)\b/.test(t)) return 'gotas';
    if (/\b(xarope|suspensao|solucao oral)\b/.test(t)) return 'xarope';
    if (/\b(injetavel|injecao|ampola|inj)\b/.test(t)) return 'injecao';
    if (/\b(pomada|creme|gel)\b/.test(t)) return 'pomada';
    return 'comprimido';
  }

  /** Quantas vezes por dia, a partir de frases como "8/8h", "a cada 6 horas" ou "2x ao dia". */
  private detectTimesPerDay(ctx: string): number | null {
    const t = strip(ctx.toLowerCase());
    const clamp = (n: number) => Math.min(6, Math.max(1, Math.round(n)));

    let m = t.match(/a cada\s+(\d{1,2})\s*(?:h|hs|horas?)\b/);
    if (m) return clamp(24 / Number(m[1]));

    m = t.match(/\b(\d{1,2})\s*\/\s*\1\s*(?:h|hs|horas?)?\b/);
    if (m && Number(m[1]) > 1) return clamp(24 / Number(m[1]));

    m = t.match(/de\s+(\d{1,2})\s+em\s+\1\s+(?:h|hs|horas?)/);
    if (m) return clamp(24 / Number(m[1]));

    m = t.match(/(\d)\s*(?:x|vezes)\s*(?:ao|por|no|\/)?\s*dia/);
    if (m) return clamp(Number(m[1]));

    m = t.match(/\b(uma|duas|tres|quatro|cinco|seis)\s+vezes?\s+(?:ao|por|no)\s+dia/);
    if (m) return clamp(WORD_NUMBERS[m[1]]);

    if (/\b(pela manha|de manha|ao acordar|a noite|antes de dormir|ao deitar)\b/.test(t)) return 1;
    return null;
  }

  private detectDuration(ctx: string): number | null {
    const t = strip(ctx.toLowerCase());
    let m = t.match(/(?:por|durante)\s+(\d{1,3})\s*dias?/);
    if (m) return Number(m[1]);
    m = t.match(/(?:por|durante)\s+(\d{1,2})\s*semanas?/);
    if (m) return Number(m[1]) * 7;
    m = t.match(/(?:por|durante)\s+(\d{1,2})\s*mes(?:es)?/);
    if (m) return Number(m[1]) * 30;
    return null;
  }
}
