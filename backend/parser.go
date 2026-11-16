package main

import (
	"math"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"unicode"
	"unicode/utf8"
)

type PrescriptionCandidate struct {
	Name         string   `json:"name"`
	Dosage       string   `json:"dosage"`
	Type         string   `json:"type"`
	TimesPerDay  int      `json:"timesPerDay"`
	Times        []string `json:"times"`
	DurationDays *int     `json:"durationDays"`
	Instruction  *string  `json:"instruction"` // trecho da receita usado para tirar a frequencia
	RawLine      string   `json:"rawLine"`
}

var (
	doseRE       = regexp.MustCompile(`(?i)(\d+(?:[.,]\d+)?)\s*(mg|mcg|µg|ug|g|ml|ui|%)`)
	ignoreLineRE = regexp.MustCompile(`(?i)\b(crm|cpf|rg|crf|cnpj|telefone|fone|cep)\b`)
	spacesRE     = regexp.MustCompile(`\s+`)

	numberingRE  = regexp.MustCompile(`^\s*\d+\s*[.)\-–]\s*`)
	usoRE        = regexp.MustCompile(`(?i)^uso\s+(oral|interno|externo|topico|tópico)\s*[:\-–]?\s*`)
	verbRE       = regexp.MustCompile(`(?i)^(tomar|usar|aplicar|ingerir)\s+`)
	qtyRE        = regexp.MustCompile(`(?i)^\d+\s*(comprimidos?|capsulas?|cápsulas?|cp|caps?|gotas?|ml)\s+(de\s+)?`)
	trailingRE   = regexp.MustCompile(`[-–:,;(]+\s*$`)
	deRE         = regexp.MustCompile(`(?i)\sde\s`)
	hasLettersRE = regexp.MustCompile(`(?i)[a-zà-ÿ]{3}`)

	everyRE    = regexp.MustCompile(`a cada\s+(\d{1,2})\s*(?:h|hs|horas?)\b`)
	slashRE    = regexp.MustCompile(`\b(\d{1,2})\s*/\s*(\d{1,2})\s*(?:h|hs|horas?)?\b`)
	deEmRE     = regexp.MustCompile(`de\s+(\d{1,2})\s+em\s+(\d{1,2})\s+(?:h|hs|horas?)`)
	timesDayRE = regexp.MustCompile(`(\d)\s*(?:x|vezes)\s*(?:ao|por|no|/)?\s*dia`)
	wordDayRE  = regexp.MustCompile(`\b(uma|duas|tres|quatro|cinco|seis)\s+vezes?\s+(?:ao|por|no)\s+dia`)
	onceRE     = regexp.MustCompile(`\b(pela manha|de manha|ao acordar|a noite|antes de dormir|ao deitar)\b`)

	daysRE   = regexp.MustCompile(`(?:por|durante)\s+(\d{1,3})\s*dias?`)
	weeksRE  = regexp.MustCompile(`(?:por|durante)\s+(\d{1,2})\s*semanas?`)
	monthsRE = regexp.MustCompile(`(?:por|durante)\s+(\d{1,2})\s*mes(?:es)?`)

	typeRules = []struct {
		re  *regexp.Regexp
		typ string
	}{
		{regexp.MustCompile(`\b(comprimido|comp\.?|cp|dragea)s?\b`), "comprimido"},
		{regexp.MustCompile(`\b(capsula|caps?)s?\b`), "capsula"},
		{regexp.MustCompile(`\b(gota|gotas|gt)\b`), "gotas"},
		{regexp.MustCompile(`\b(xarope|suspensao|solucao oral)\b`), "xarope"},
		{regexp.MustCompile(`\b(injetavel|injecao|ampola|inj)\b`), "injecao"},
		{regexp.MustCompile(`\b(pomada|creme|gel)\b`), "pomada"},
	}

	defaultTimes = map[int][]string{
		1: {"08:00"},
		2: {"08:00", "20:00"},
		3: {"08:00", "14:00", "20:00"},
		4: {"06:00", "12:00", "18:00", "22:00"},
		5: {"06:00", "10:00", "14:00", "18:00", "22:00"},
		6: {"06:00", "10:00", "14:00", "18:00", "22:00", "02:00"},
	}

	wordNumbers = map[string]int{"uma": 1, "duas": 2, "tres": 3, "quatro": 4, "cinco": 5, "seis": 6}

	accents = strings.NewReplacer("á", "a", "à", "a", "â", "a", "ã", "a", "ä", "a",
		"é", "e", "è", "e", "ê", "e", "ë", "e", "í", "i", "ì", "i", "î", "i", "ï", "i",
		"ó", "o", "ò", "o", "ô", "o", "õ", "o", "ö", "o", "ú", "u", "ù", "u", "û", "u", "ü", "u", "ç", "c")
)

// normalize deixa o texto em minusculas e sem acentos para comparar padroes.
func normalize(s string) string { return accents.Replace(strings.ToLower(s)) }

// findDose acha a primeira dosagem do texto. "5 gotas" nao conta como "5 g":
// a unidade nao pode ser seguida de letra.
func findDose(s string) (m []string, start int, ok bool) {
	for _, idx := range doseRE.FindAllStringSubmatchIndex(s, -1) {
		if end := idx[1]; end < len(s) {
			next, _ := utf8.DecodeRuneInString(s[end:])
			if l := unicode.ToLower(next); (l >= 'a' && l <= 'z') || (l >= 'à' && l <= 'ÿ') {
				continue
			}
		}
		return []string{s[idx[0]:idx[1]], s[idx[2]:idx[3]], s[idx[4]:idx[5]]}, idx[0], true
	}
	return nil, 0, false
}

// PrescriptionParser le o texto bruto de uma receita (OCR ou PDF) e tenta identificar
// medicamentos, dosagem, frequencia de uso e duracao do tratamento.
// E uma heuristica: o usuario sempre revisa o resultado antes de salvar.
type PrescriptionParser struct{}

func (p *PrescriptionParser) Parse(text string) []PrescriptionCandidate {
	var lines []string
	for _, l := range strings.Split(text, "\n") {
		if l = strings.TrimSpace(spacesRE.ReplaceAllString(l, " ")); l != "" {
			lines = append(lines, l)
		}
	}

	results := []PrescriptionCandidate{}
	seen := map[string]bool{}

	for i, line := range lines {
		dose, at, ok := findDose(line)
		if !ok || ignoreLineRE.MatchString(line) {
			continue
		}
		prev := ""
		if i > 0 {
			prev = lines[i-1]
		}
		name := p.extractName(line[:at], prev)
		if name == "" {
			continue
		}

		dosage := p.normalizeDosage(dose[1], dose[2])
		key := strings.ToLower(name) + "|" + strings.ToLower(dosage)
		if seen[key] {
			continue
		}
		seen[key] = true

		// contexto: a propria linha + as proximas ate aparecer outra linha com dose
		context := []string{line}
		for j := i + 1; j < min(len(lines), i+3); j++ {
			if _, _, has := findDose(lines[j]); has {
				break
			}
			context = append(context, lines[j])
		}
		ctx := strings.Join(context, " ")

		perDay, detected := p.detectTimesPerDay(ctx)
		if !detected {
			perDay = 1
		}
		c := PrescriptionCandidate{
			Name: name, Dosage: dosage, Type: p.detectType(ctx),
			TimesPerDay: perDay, Times: slices.Clone(defaultTimes[perDay]),
			DurationDays: p.detectDuration(ctx), RawLine: line,
		}
		if detected {
			c.Instruction = &ctx
		}
		results = append(results, c)
	}
	return results
}

func (p *PrescriptionParser) extractName(before, previousLine string) string {
	name := numberingRE.ReplaceAllString(before, "")
	name = usoRE.ReplaceAllString(name, "")
	name = verbRE.ReplaceAllString(name, "")
	name = qtyRE.ReplaceAllString(name, "")
	name = strings.TrimSpace(trailingRE.ReplaceAllString(name, ""))

	// linhas tipo "1 comprimido de Losartana": pega o que vem depois do " de "
	if parts := deRE.Split(name, -1); len(parts) == 2 && utf8.RuneCountInString(name) > 25 {
		name = parts[1]
	}

	// dose no comeco da linha: o nome pode estar na linha anterior
	if utf8.RuneCountInString(name) < 3 && previousLine != "" {
		if _, _, has := findDose(previousLine); !has {
			name = strings.TrimSpace(numberingRE.ReplaceAllString(previousLine, ""))
		}
	}

	name = spacesRE.ReplaceAllString(name, " ")
	if words := strings.Split(name, " "); len(words) > 4 {
		name = strings.Join(words[len(words)-3:], " ")
	}
	if n := utf8.RuneCountInString(name); n < 3 || n > 60 || !hasLettersRE.MatchString(name) {
		return ""
	}
	first, size := utf8.DecodeRuneInString(name)
	return string(unicode.ToUpper(first)) + name[size:]
}

func (p *PrescriptionParser) normalizeDosage(value, unit string) string {
	u := strings.ToLower(unit)
	switch u {
	case "ui":
		u = "UI"
	case "ug", "µg":
		u = "mcg"
	}
	return value + u
}

func (p *PrescriptionParser) detectType(ctx string) string {
	t := normalize(ctx)
	for _, rule := range typeRules {
		if rule.re.MatchString(t) {
			return rule.typ
		}
	}
	return "comprimido"
}

// detectTimesPerDay entende frases como "8/8h", "a cada 6 horas" ou "2x ao dia".
func (p *PrescriptionParser) detectTimesPerDay(ctx string) (int, bool) {
	t := normalize(ctx)
	fromHours := func(h string) int {
		n, _ := strconv.Atoi(h)
		return clamp(24 / float64(n))
	}

	if m := everyRE.FindStringSubmatch(t); m != nil {
		return fromHours(m[1]), true
	}
	for _, m := range slashRE.FindAllStringSubmatch(t, -1) {
		if m[1] == m[2] { // "8/8"
			if n, _ := strconv.Atoi(m[1]); n > 1 {
				return fromHours(m[1]), true
			}
			break
		}
	}
	for _, m := range deEmRE.FindAllStringSubmatch(t, -1) {
		if m[1] == m[2] { // "de 8 em 8 horas"
			return fromHours(m[1]), true
		}
	}
	if m := timesDayRE.FindStringSubmatch(t); m != nil {
		n, _ := strconv.Atoi(m[1])
		return clamp(float64(n)), true
	}
	if m := wordDayRE.FindStringSubmatch(t); m != nil {
		return clamp(float64(wordNumbers[m[1]])), true
	}
	if onceRE.MatchString(t) {
		return 1, true
	}
	return 0, false
}

// clamp limita a 1..6 doses por dia (a UI so oferece essa faixa).
func clamp(n float64) int { return int(math.Min(6, math.Max(1, math.Round(n)))) }

func (p *PrescriptionParser) detectDuration(ctx string) *int {
	t := normalize(ctx)
	for _, rule := range []struct {
		re     *regexp.Regexp
		factor int
	}{{daysRE, 1}, {weeksRE, 7}, {monthsRE, 30}} {
		if m := rule.re.FindStringSubmatch(t); m != nil {
			n, _ := strconv.Atoi(m[1])
			days := n * rule.factor
			return &days
		}
	}
	return nil
}
