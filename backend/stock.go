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
func (medication *Medication) View() MedicationView {
	v := MedicationView{
		ID: medication.ID, Name: medication.Name, Type: medication.Type, Dosage: medication.Dosage, Quantity: medication.Quantity,
		UnitsPerDose: medication.UnitsPerDose, Times: medication.Times, StartDate: medication.StartDate, EndDate: medication.EndDate,
		Notes: medication.Notes, Active: medication.Active, TimesPerDay: len(medication.Times), MinStock: medication.MinStock,
	}
	if daily := len(medication.Times) * medication.UnitsPerDose; daily > 0 {
		left := medication.Quantity / daily
		v.DaysLeft = &left
		v.LowStock = left <= lowStockDays
	}
	// estoque minimo definido pelo usuario tem prioridade sobre a regra dos dias
	if medication.MinStock > 0 {
		v.LowStock = medication.Quantity <= medication.MinStock
	}
	return v
}
