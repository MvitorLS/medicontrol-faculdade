package main

const lowStockDays = 3

type MedicationView struct {
	ID           int64    `json:"id"`
	Name         string   `json:"name"`
	Type         string   `json:"type"`
	Dosage       string   `json:"dosage"`
	Quantity     int      `json:"quantity"`
	UnitsPerDose int      `json:"unitsPerDose"`
	Times        []string `json:"times"`
	StartDate    string   `json:"startDate"`
	EndDate      *string  `json:"endDate"`
	Notes        *string  `json:"notes"`
	Active       bool     `json:"active"`
	TimesPerDay  int      `json:"timesPerDay"`
	DaysLeft     *int     `json:"daysLeft"`
	LowStock     bool     `json:"lowStock"`
	MinStock     int      `json:"minStock"`
}

// View aplica a regra de estoque: quantos dias o que sobrou ainda dura.
func (m *Medication) View() MedicationView {
	v := MedicationView{
		ID: m.ID, Name: m.Name, Type: m.Type, Dosage: m.Dosage, Quantity: m.Quantity,
		UnitsPerDose: m.UnitsPerDose, Times: m.Times, StartDate: m.StartDate, EndDate: m.EndDate,
		Notes: m.Notes, Active: m.Active, TimesPerDay: len(m.Times), MinStock: m.MinStock,
	}
	if daily := len(m.Times) * m.UnitsPerDose; daily > 0 {
		left := m.Quantity / daily
		v.DaysLeft = &left
		v.LowStock = left <= lowStockDays
	}
	// estoque minimo definido pelo usuario tem prioridade sobre a regra dos dias
	if m.MinStock > 0 {
		v.LowStock = m.Quantity <= m.MinStock
	}
	return v
}
