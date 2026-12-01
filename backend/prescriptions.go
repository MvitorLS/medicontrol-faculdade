package main

import (
	"errors"
	"io"
	"net/http"
	"strings"
)

const maxUpload = 10 << 20 // 10 MB

// scanPrescription recebe PDF/foto da receita (campo "file") e devolve os medicamentos
// encontrados para revisao. O arquivo nao e gravado em disco.
func (server *Server) scanPrescription(response http.ResponseWriter, request *http.Request) error {
	request.Body = http.MaxBytesReader(response, request.Body, maxUpload+1<<20)
	file, header, err := request.FormFile("file")
	if err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			return httpErr(http.StatusRequestEntityTooLarge, "Arquivo muito grande (maximo 10 MB).")
		}
		return httpErr(http.StatusBadRequest, `Envie o arquivo da receita no campo "file".`)
	}
	defer file.Close()

	mime := header.Header.Get("Content-Type")
	if !strings.HasPrefix(mime, "image/") && mime != "application/pdf" {
		return httpErr(http.StatusUnsupportedMediaType, "Envie uma imagem (JPG, PNG) ou um PDF.")
	}
	data, err := io.ReadAll(io.LimitReader(file, maxUpload+1))
	if err != nil {
		return err
	}
	if len(data) > maxUpload {
		return httpErr(http.StatusRequestEntityTooLarge, "Arquivo muito grande (maximo 10 MB).")
	}

	text, err := server.ocr.ExtractText(request.Context(), data, mime)
	if err != nil {
		return err
	}
	writeJSON(response, http.StatusOK, map[string]any{"text": text, "candidates": server.parser.Parse(text)})
	return nil
}
