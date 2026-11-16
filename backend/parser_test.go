package main

import (
	"slices"
	"strings"
	"testing"
)

var parser = &PrescriptionParser{}

func TestExtraiMedicamentoDoseFrequenciaEDuracao(t *testing.T) {
	list := parser.Parse("1. Amoxicilina 500mg - tomar 1 capsula de 8/8h por 7 dias")
	if len(list) != 1 {
		t.Fatalf("esperava 1 medicamento, veio %d", len(list))
	}
	med := list[0]
	if med.Name != "Amoxicilina" || med.Dosage != "500mg" || med.Type != "capsula" || med.TimesPerDay != 3 {
		t.Errorf("resultado inesperado: %+v", med)
	}
	if med.DurationDays == nil || *med.DurationDays != 7 {
		t.Errorf("duracao esperada 7 dias, veio %v", med.DurationDays)
	}
}

func TestLe2xAoDiaEACada12Horas(t *testing.T) {
	list := parser.Parse(strings.Join([]string{
		"Dipirona 500 mg", "Tomar 1 comprimido 2x ao dia", "Losartana 50mg", "a cada 12 horas",
	}, "\n"))
	if len(list) != 2 || list[0].TimesPerDay != 2 || list[1].TimesPerDay != 2 {
		t.Fatalf("resultado inesperado: %+v", list)
	}
}

func TestIgnoraCabecalhoEJuntaDuplicados(t *testing.T) {
	list := parser.Parse(strings.Join([]string{
		"Dr. Joao CRM 12345 PR", "Paciente: Maria", "Ibuprofeno 600mg", "Ibuprofeno 600mg",
	}, "\n"))
	if len(list) != 1 || list[0].Name != "Ibuprofeno" {
		t.Fatalf("resultado inesperado: %+v", list)
	}
}

func TestSemFrequenciaAssume1xAoDia(t *testing.T) {
	list := parser.Parse("Vitamina D 2000UI")
	if len(list) != 1 || list[0].TimesPerDay != 1 || !slices.Equal(list[0].Times, []string{"08:00"}) {
		t.Fatalf("resultado inesperado: %+v", list)
	}
}

func TestGotasNaoViramGramas(t *testing.T) {
	if list := parser.Parse("Dipirona 5 gotas"); len(list) != 0 {
		t.Fatalf("nao deveria achar dosagem: %+v", list)
	}
}
