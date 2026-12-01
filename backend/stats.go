package main

import (
	"math"
	"sort"
	"strings"
)

type DayStat struct {
	Date    string `json:"date"`
	Taken   int    `json:"taken"`
	Skipped int    `json:"skipped"`
	Missed  int    `json:"missed"`
}

type MedicationStat struct {
	MedicationID int64  `json:"medicationId"`
	Name         string `json:"name"`
	Taken        int    `json:"taken"`
	Total        int    `json:"total"`
	Rate         int    `json:"rate"`
}

type AdherenceReport struct {
	Total        int              `json:"total"`
	Taken        int              `json:"taken"`
	Skipped      int              `json:"skipped"`
	Missed       int              `json:"missed"`
	Rate         int              `json:"rate"` // 0..100
	ByDay        []DayStat        `json:"byDay"`
	ByMedication []MedicationStat `json:"byMedication"`
}

func percent(part, total int) int {
	if total == 0 {
		return 0
	}
	return int(math.Round(float64(part) / float64(total) * 100))
}

// adherence calcula a adesao ao tratamento: so contam doses ja resolvidas (tomadas, puladas)
// e as esquecidas de dias anteriores. Doses de hoje ainda pendentes ficam de fora.
func adherence(doses []ScheduledDose) AdherenceReport {
	rep := AdherenceReport{ByDay: []DayStat{}, ByMedication: []MedicationStat{}}
	byDay := map[string]*DayStat{}
	byMed := map[int64]*MedicationStat{}

	for _, d := range doses {
		if d.Status == "pending" || d.Status == "snoozed" {
			continue
		}
		rep.Total++

		day := byDay[d.Date]
		if day == nil {
			day = &DayStat{Date: d.Date}
			byDay[d.Date] = day
		}
		med := byMed[d.MedicationID]
		if med == nil {
			med = &MedicationStat{MedicationID: d.MedicationID, Name: d.Name}
			byMed[d.MedicationID] = med
		}
		med.Total++

		switch d.Status {
		case "taken":
			rep.Taken++
			day.Taken++
			med.Taken++
		case "skipped":
			rep.Skipped++
			day.Skipped++
		case "missed":
			rep.Missed++
			day.Missed++
		}
	}
	rep.Rate = percent(rep.Taken, rep.Total)

	for _, d := range byDay {
		rep.ByDay = append(rep.ByDay, *d)
	}
	sort.Slice(rep.ByDay, func(i, j int) bool { return rep.ByDay[i].Date < rep.ByDay[j].Date })

	for _, m := range byMed {
		m.Rate = percent(m.Taken, m.Total)
		rep.ByMedication = append(rep.ByMedication, *m)
	}
	sort.Slice(rep.ByMedication, func(i, j int) bool {
		return strings.ToLower(rep.ByMedication[i].Name) < strings.ToLower(rep.ByMedication[j].Name)
	})
	return rep
}
